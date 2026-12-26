//! The App Sandbox, which the Mac App Store requires. An app in it only reaches
//! files picked in a system dialog, and loses them when it closes. A bookmark
//! made while it still has access gives that back the next time. Outside the
//! sandbox, none of this does anything.

use std::{
    collections::{BTreeMap, HashSet},
    fs, io,
    path::{Path, PathBuf},
    sync::Mutex,
};

use objc2::{AnyThread, runtime::Bool};
use objc2_foundation::{
    NSData, NSDataBase64DecodingOptions, NSDataBase64EncodingOptions, NSString, NSURL,
    NSURLBookmarkCreationOptions, NSURLBookmarkResolutionOptions,
};

/// Whether the app runs in the sandbox, which only the one from the Mac App
/// Store does.
pub fn on() -> bool {
    std::env::var_os("APP_SANDBOX_CONTAINER_ID").is_some()
}

/// The home folder of the person using the app. In the sandbox, `HOME` is
/// `Library/Containers/<identifier>/Data` in it.
pub fn real_home(home: &Path) -> &Path {
    if on() {
        home.ancestors().nth(4).unwrap_or(home)
    } else {
        home
    }
}

/// Access to what was picked in a dialog, kept from one launch to the next.
pub struct Bookmarks {
    file: PathBuf,
    kept: Mutex<BTreeMap<PathBuf, String>>,
    /// What the app has access to until it closes.
    open: Mutex<HashSet<PathBuf>>,
}

impl Bookmarks {
    /// None outside the sandbox.
    pub fn load(file: PathBuf) -> Option<Self> {
        on().then(|| Self {
            kept: Mutex::new(
                fs::read(&file)
                    .ok()
                    .and_then(|json| serde_json::from_slice(&json).ok())
                    .unwrap_or_default(),
            ),
            open: Mutex::default(),
            file,
        })
    }

    /// Keeps access to a file or folder a dialog just gave access to.
    pub fn keep(&self, path: &Path) -> io::Result<()> {
        self.open.lock().unwrap().insert(path.to_path_buf());
        // Some network disks have no bookmarks. Access lasts until the app
        // closes, then.
        let Some(bookmark) = bookmark(path) else {
            eprintln!("Could not keep access to {}", path.display());
            return Ok(());
        };
        let mut kept = self.kept.lock().unwrap();
        kept.retain(|other, _| !other.starts_with(path));
        kept.insert(path.to_path_buf(), bookmark);
        fs::write(
            &self.file,
            serde_json::to_vec(&*kept).map_err(io::Error::from)?,
        )
    }

    /// Whether the app has access to `path`, after asking for it back if it was
    /// picked in an earlier launch. Only then, since macOS limits how many
    /// bookmarks can be open at once.
    pub fn reach(&self, path: &Path) -> bool {
        if self.open.lock().unwrap().contains(path) {
            return true;
        }
        let kept = self.kept.lock().unwrap().get(path).cloned();
        let Some(stale) = kept.and_then(|bookmark| open(&bookmark)) else {
            return false;
        };
        self.open.lock().unwrap().insert(path.to_path_buf());
        if stale && let Err(error) = self.keep(path) {
            eprintln!("Could not renew access to {}: {error}", path.display());
        }
        true
    }
}

fn bookmark(path: &Path) -> Option<String> {
    let url = if path.is_dir() {
        NSURL::from_directory_path(path)
    } else {
        NSURL::from_file_path(path)
    }?;
    let data = url
        .bookmarkDataWithOptions_includingResourceValuesForKeys_relativeToURL_error(
            NSURLBookmarkCreationOptions::WithSecurityScope,
            None,
            None,
        )
        .ok()?;
    let text = data.base64EncodedStringWithOptions(NSDataBase64EncodingOptions::empty());
    Some(text.to_string())
}

/// Gets access back until the app closes. The answer is whether the bookmark
/// should be made again, or None without access.
fn open(bookmark: &str) -> Option<bool> {
    let data = NSData::initWithBase64EncodedString_options(
        NSData::alloc(),
        &NSString::from_str(bookmark),
        NSDataBase64DecodingOptions::empty(),
    )?;
    let mut stale = Bool::NO;
    let url = unsafe {
        NSURL::URLByResolvingBookmarkData_options_relativeToURL_bookmarkDataIsStale_error(
            &data,
            NSURLBookmarkResolutionOptions::WithSecurityScope
                | NSURLBookmarkResolutionOptions::WithoutUI,
            None,
            &mut stale,
        )
    }
    .ok()?;
    unsafe { url.startAccessingSecurityScopedResource() }.then(|| stale.as_bool())
}
