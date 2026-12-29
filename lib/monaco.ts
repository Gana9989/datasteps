import { loader, type Monaco } from '@monaco-editor/react'

loader.config({ paths: { vs: '/runtime/vs' } })
export function configure(monaco: Monaco) {
  for (const dark of [false, true])
    monaco.editor.defineTheme(dark ? 'data-night' : 'data-day', {
      base: dark ? 'vs-dark' : 'vs',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: dark ? 'cfa5ff' : '8246d2' },
        { token: 'number', foreground: dark ? '7cb6ff' : '1267c9' },
        { token: 'string', foreground: dark ? '6be3bc' : '08705d' },
        { token: 'identifier', foreground: dark ? 'e1e6ff' : '24334c' },
        { token: 'delimiter', foreground: dark ? 'ced1de' : '384058' },
        {
          token: 'comment',
          foreground: dark ? 'a2aec8' : '606b83',
          fontStyle: 'italic',
        },
      ],
      colors: {
        'editor.background': dark ? '#191d2b' : '#ffffff',
        'editor.foreground': dark ? '#f4f2fa' : '#252839',
        'editorLineNumber.foreground': dark ? '#9faac7' : '#657088',
        'editorLineNumber.activeForeground': dark ? '#bcacff' : '#7561cd',
        'editor.selectionBackground': dark ? '#3f3865' : '#e5dfff',
        'editorCursor.foreground': '#8264fb',
      },
    })
}
