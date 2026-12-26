//! Prints Markdown notes for **Save as PDF**. WebKit only lets an app print a
//! whole web view, not a frame in it, which is where the editor lays notes out.
//! `print.js` sends that frame's page here, to print it from a view of its own.

use std::{cell::RefCell, path::Path};

use objc2::{
    DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send, rc::Retained,
    runtime::ProtocolObject, sel,
};
use objc2_app_kit::{NSPrintInfo, NSPrintOperation, NSWindow};
use objc2_foundation::{NSCopying, NSObject, NSObjectProtocol, NSPoint, NSRect, NSSize, NSString};
use objc2_web_kit::{
    WKNavigation, WKNavigationDelegate, WKWebView, WKWebViewConfiguration, WKWebsiteDataStore,
};
use tauri::{
    WebviewWindow,
    ipc::{InvokeBody, Request},
};

thread_local! {
    /// The note being printed. Its web view has to last as long as the dialog.
    static PRINTING: RefCell<Option<Retained<Printer>>> = const { RefCell::new(None) };
}

/// Opens the print dialog for the page in the request's body, which becomes a
/// PDF with the name in its `name` header.
#[tauri::command]
pub fn print_note(window: WebviewWindow, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(page) = request.body() else {
        return Err("Expected a page".into());
    };
    let page = String::from_utf8_lossy(page).into_owned();
    let name = request
        .headers()
        .get("name")
        .map(|name| percent_encoding::percent_decode(name.as_bytes()).decode_utf8_lossy())
        .unwrap_or_default()
        .into_owned();
    window
        .with_webview(move |webview| {
            let view = unsafe { &*webview.inner().cast::<WKWebView>() };
            if let Some(window) = view.window() {
                Printer::start(window, &name, &page);
            }
        })
        .map_err(|error| error.to_string())
}

struct Job {
    view: Retained<WKWebView>,
    window: Retained<NSWindow>,
    name: Retained<NSString>,
}

define_class!(
    // SAFETY: NSObject has no rules for its subclasses, and this has no Drop.
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[ivars = Job]
    struct Printer;

    unsafe impl NSObjectProtocol for Printer {}

    unsafe impl WKNavigationDelegate for Printer {
        #[unsafe(method(webView:didFinishNavigation:))]
        fn loaded(&self, _: &WKWebView, _: Option<&WKNavigation>) {
            self.print();
        }
    }

    impl Printer {
        #[unsafe(method(printOperationDidRun:success:contextInfo:))]
        fn printed(&self, _: &NSPrintOperation, _: bool, _: *mut std::ffi::c_void) {
            // Another note may have taken its place since.
            let done = PRINTING.with_borrow_mut(|printing| {
                printing.take_if(|printer| std::ptr::eq(&**printer, self))
            });
            // Dropped once this method is over.
            if let Some(done) = done {
                let _ = Retained::autorelease_ptr(done);
            }
        }
    }
);

impl Printer {
    fn start(window: Retained<NSWindow>, name: &str, page: &str) {
        let mtm = MainThreadMarker::from(&*window);
        // The height has no effect on the note, but one as tall as the paper
        // adds a blank page.
        let frame = NSRect::new(NSPoint::ZERO, NSSize::new(516.0, 283.0));
        let view = unsafe {
            let configuration = WKWebViewConfiguration::new(mtm);
            // A note prints as the editor drew it, with nothing left to run.
            configuration
                .defaultWebpagePreferences()
                .setAllowsContentJavaScript(false);
            configuration.setWebsiteDataStore(&WKWebsiteDataStore::nonPersistentDataStore(mtm));
            WKWebView::initWithFrame_configuration(WKWebView::alloc(mtm), frame, &configuration)
        };
        let printer = Self::alloc(mtm).set_ivars(Job {
            view: view.clone(),
            window,
            name: NSString::from_str(name),
        });
        let printer: Retained<Self> = unsafe { msg_send![super(printer), init] };
        unsafe {
            view.setNavigationDelegate(Some(ProtocolObject::from_ref(&*printer)));
            view.loadHTMLString_baseURL(&NSString::from_str(page), None);
        }
        PRINTING.set(Some(printer));
    }

    fn print(&self) {
        let Job { view, window, name } = self.ivars();
        let info = NSPrintInfo::sharedPrintInfo().copy();
        // The editor lays notes out for A4 in its CSS, but WebKit takes the size
        // from here. On shorter paper a blank page follows the note.
        info.setPaperSize(NSSize::new(595.0, 842.0));
        #[cfg(feature = "probe")]
        super::probe::print_to_file(&info);
        let operation = unsafe { view.printOperationWithPrintInfo(&info) };
        let name = name.to_string();
        let title = Path::new(&name).file_stem().unwrap_or(name.as_ref());
        operation.setJobTitle(Some(&NSString::from_str(&title.to_string_lossy())));
        if let Some(pages) = operation.view() {
            // Nothing is drawn on the pages while their view has no size.
            pages.setFrame(view.bounds());
        }
        #[cfg(feature = "probe")]
        super::probe::skip_dialog(&operation);
        unsafe {
            operation.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
                window,
                Some(self),
                Some(sel!(printOperationDidRun:success:contextInfo:)),
                std::ptr::null_mut(),
            );
        }
    }
}
