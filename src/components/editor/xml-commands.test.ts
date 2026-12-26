import { history, undo } from '@codemirror/commands'
import { foldedRanges } from '@codemirror/language'
import { EditorSelection, EditorState } from '@codemirror/state'
import { EditorView } from '@codemirror/view'
import { afterEach, describe, expect, it } from 'vitest'

import { fileIdField } from './file-id'
import { foldFile } from './fold-all'
import { languageExtension, structureGutters } from './language'
import { runXml } from './xml-commands'
import { sessionStore } from '#/lib/store/session'
import type { XmlAction } from './xml-commands'

let view: EditorView
afterEach(() => view.destroy())

/** Bars mark cursors. Brackets mark a selected range. */
function open(source: string, language: 'xml' | 'json' = 'xml') {
  const ranges = []
  let doc = ''
  let start = -1
  for (const ch of source) {
    if (ch === '|') ranges.push(EditorSelection.cursor(doc.length))
    else if (ch === '«') start = doc.length
    else if (ch === '»') ranges.push(EditorSelection.range(start, doc.length))
    else doc += ch
  }
  view = new EditorView({
    state: EditorState.create({
      doc,
      selection: EditorSelection.create(ranges),
      extensions: [
        fileIdField.init(() => 'fold-test'),
        languageExtension(language),
        structureGutters(language),
        EditorState.allowMultipleSelections.of(true),
        history(),
      ],
    }),
  })
  return doc
}

function selected() {
  return view.state.selection.ranges.map(({ from, to }) =>
    view.state.sliceDoc(from, to),
  )
}

describe('XML commands', () => {
  const edits: Array<[XmlAction, string, string, string[]?]> = [
    [
      'rename',
      '<r><|a id="a">a</a><p:a/><a/></r>',
      '<r><b id="a">a</b><p:a/><b/></r>',
      ['b'],
    ],
    [
      'case',
      '<r><s:|productID></s:productID><|otherID/></r>',
      '<r><s:product_id></s:product_id><other_id/></r>',
      ['2'],
    ],
    [
      'wrap',
      '<r>\n  «<a/>\n  <b/>»\n</r>',
      '<r>\n  <row>\n    <a/>\n    <b/>\n  </row>\n</r>',
      ['row'],
    ],
    [
      'unwrap',
      '<r>\n  <|row>\n    <a/>\n    <b/>\n  </row>\n</r>',
      '<r>\n  <a/>\n  <b/>\n</r>',
    ],
    [
      'toggle',
      '<r>«<a x="1" /><b></b><c>42</c>»</r>',
      '<r><a x="1"></a><b/><c>42</c></r>',
    ],
    [
      'duplicate',
      '<r>\n  <|a><b/></a>\n</r>',
      '<r>\n  <a><b/></a>\n  <a><b/></a>\n</r>',
    ],
    [
      'up',
      '<r>\n  <a/>\n  «<b/>\n  <c/>»\n</r>',
      '<r>\n  <b/>\n  <c/>\n  <a/>\n</r>',
    ],
    ['down', '<r><|a/><b/><|c/><d/></r>', '<r><b/><a/><d/><c/></r>'],
    ['comment', '<r>«<a/><b/>»<c/></r>', '<r><!--<a/><b/>--><c/></r>'],
    ['uncomment', '<r><!--<|a/>--><b/></r>', '<r><a/><b/></r>'],
    [
      'replace',
      '<r>«<s:a s:x="1"><s:b/></s:a>»<s:c/></r>',
      '<r><p:a s:x="1"><p:b/></p:a><s:c/></r>',
      ['s', 'p'],
    ],
    [
      'declare',
      '<r><group><s:|a/><s:|b/></group></r>',
      '<r><group xmlns:s="urn:a&amp;b"><s:a/><s:b/></group></r>',
      ['s', 'urn:a&b'],
    ],
    [
      'unused',
      '<|r xmlns="d" xmlns:a="1" xmlns:b="2" xmlns:c="3" xmlns:s="4"><x xmlns:a="alias" a:id="1" type="b:t"/><s:y/></r>',
      '<r xmlns="d" xmlns:b="2" xmlns:s="4"><x xmlns:a="alias" a:id="1" type="b:t"/><s:y/></r>',
    ],
    [
      'addAttr',
      '<r>«<a/><a x="1"/>»<b/></r>',
      '<r><a x="&quot;&amp;"/><a x="1"/><b/></r>',
      ['x', '"&'],
    ],
    [
      'removeAttr',
      '<r><|a x="1" y="2"/><|b x="3"/></r>',
      '<r><a y="2"/><b/></r>',
      ['x'],
    ],
    [
      'clear',
      '<|r xmlns:s="urn:s"><s:a id="1">abc</s:a><!--hi--><b><![CDATA[abc]]></b></r>',
      '<r xmlns:s="urn:s"><s:a id=""></s:a><!--hi--><b><![CDATA[]]></b></r>',
    ],
    [
      'prune',
      '<|r><a><x/> </a><b attr=""/><c><!-- hi --></c><d>0</d></r>',
      '<r><b attr=""/><c><!-- hi --></c><d>0</d></r>',
    ],
    [
      'toChildren',
      '<|r xmlns:p="uri" p:x="a&amp;b" id="1"/>',
      '<r xmlns:p="uri"><p:x>a&amp;b</p:x><id>1</id></r>',
    ],
    [
      'toAttrs',
      '<|r x="1"><x>2</x><a>1</a><a>2</a><b>"&amp;</b><c id="1"/></r>',
      '<r x="1" b="&quot;&amp;"><x>2</x><a>1</a><a>2</a><c id="1"/></r>',
    ],
  ]
  it.each(edits)(
    '%s edits exactly the intended XML in one undo step',
    (action, source, expected, args) => {
      const original = open(source)
      runXml(view, action, args)
      expect(view.state.sliceDoc()).toBe(expected)
      expect(undo(view)).toBe(true)
      expect(view.state.sliceDoc()).toBe(original)
    },
  )
  it('expands the value, element and parent, even next to another sibling', () => {
    open('<r><b/><a>te|xt</a></r>')
    for (const range of ['text', '<a>text</a>', '<r><b/><a>text</a></r>']) {
      runXml(view, 'expand')
      expect(selected()).toEqual([range])
    }
  })
  it('jumps both ways and selects inner XML', () => {
    const text = open('<r><|a><b/></a></r>')
    runXml(view, 'jump')
    expect(view.state.selection.main.head).toBe(text.indexOf('</a>') + 2)
    runXml(view, 'jump')
    expect(view.state.selection.main.head).toBe(4)
    runXml(view, 'inner')
    expect(selected()).toEqual(['<b/>'])
  })
  it('selects whole matching elements with exact prefixes', () => {
    open('<r><|a>1</a><s:a/><a/></r>')
    runXml(view, 'select')
    expect(selected()).toEqual(['<a>1</a>', '<a/>'])
  })
  it('selects missing prefixes on tags and attributes with nested scopes', () => {
    open('<|r xml:lang="en"><a xmlns:x="urn:x"><x:b/></a><x:c y:id="1"/></r>')
    runXml(view, 'missing')
    expect(selected()).toEqual(['x', 'y'])
  })
  it('can declare a missing prefix detected on an attribute', () => {
    open('<r><|row x:id="1"/></r>')
    runXml(view, 'missing')
    runXml(view, 'declare', ['x', 'urn:id'])
    expect(view.state.sliceDoc()).toBe(
      '<r><row xmlns:x="urn:id" x:id="1"/></r>',
    )
  })
  it('keeps namespaces on unwrapped children without overriding their own declarations', () => {
    open('<r><|w xmlns:p="a"><p:x/><p:y xmlns:p="b"/></w></r>')
    runXml(view, 'unwrap')
    expect(view.state.sliceDoc()).toBe(
      '<r><p:x xmlns:p="a"/><p:y xmlns:p="b"/></r>',
    )
  })
  it('does not reindent multiline CDATA or text inside a wrapped element', () => {
    open('<r>\n  <|a><![CDATA[one\ntwo]]></a>\n</r>')
    runXml(view, 'wrap', ['row'])
    expect(view.state.sliceDoc()).toContain('<a><![CDATA[one\ntwo]]></a>')
  })
  it('keeps mixed text and sibling comments intact', () => {
    const before = open('<|r x="1">Hello <b>there</b></r>')
    runXml(view, 'toAttrs')
    runXml(view, 'toChildren')
    expect(view.state.sliceDoc()).toBe(before)
  })
  it('rejects partial markup and invalid root changes', () => {
    const original = open('<r>«<a>hi»</a><b/></r>')
    runXml(view, 'wrap', ['bad'])
    expect(view.state.sliceDoc()).toBe(original)
    view.dispatch({ selection: { anchor: 1 } })
    runXml(view, 'unwrap')
    expect(view.state.sliceDoc()).toBe(original)
  })
  it('can immediately uncomment the elements at multiple cursors', () => {
    const original = open('<r><|a/><b/><|c/></r>')
    runXml(view, 'comment')
    expect(selected()).toEqual(['<!--<a/>-->', '<!--<c/>-->'])
    runXml(view, 'uncomment')
    expect(view.state.sliceDoc()).toBe(original)
  })
  it('folds compact XML without formatting it', () => {
    open('<r><|a/></r>')
    foldFile(view, true)
    expect(foldedRanges(view.state).size).toBe(1)
    foldFile(view, false)
    expect(view.state.sliceDoc()).toBe('<r><a/></r>')
  })
  it.each(['xml', 'json'] as const)(
    'folds code and tree together in %s',
    (language) => {
      const text = open(
        language === 'xml'
          ? '<r>\n  <a>\n    <|b/>\n  </a>\n</r>'
          : '{\n  "a": {\n    "b": |1\n  }\n}',
        language,
      )
      foldFile(view, true)
      expect(foldedRanges(view.state).size).toBeGreaterThan(0)
      expect(sessionStore.state.collapsed['fold-test']).toEqual(
        language === 'xml' ? ['/r[1]', '/r[1]/a[1]'] : ['/a[1]'],
      )
      foldFile(view, false)
      expect(foldedRanges(view.state).size).toBe(0)
      expect(sessionStore.state.collapsed['fold-test']).toEqual([])
      expect(view.state.sliceDoc()).toBe(text)
    },
  )
})
