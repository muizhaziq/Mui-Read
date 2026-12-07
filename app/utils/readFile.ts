// Turns an uploaded file into text for the Claude.ai prompt.
// pdf.js and mammoth load from cdnjs on demand. Screenshots are attached in Claude.ai by the user.

export interface ReadResult { text: string; image?: boolean }

const libs: Record<string, Promise<void>> = {}
const load = (src: string) =>
  (libs[src] ||= new Promise<void>((ok, no) => {
    const s = document.createElement('script')
    s.src = src
    s.onload = () => ok()
    s.onerror = () => {
      // Forget the failure so the next try loads it again.
      delete libs[src]
      s.remove()
      no(new Error('Could not load the reader for this file type. Check your connection and try again.'))
    }
    document.head.appendChild(s)
  }))

const PDF = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/'
const MAMMOTH = 'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js'

export async function readFile(f: File, prog: (t: string) => void): Promise<ReadResult> {
  const n = f.name.toLowerCase()
  const w = window as any

  if (/\.(png|jpe?g|webp|gif)$/.test(n)) return { text: '', image: true }

  if (n.endsWith('.pdf')) {
    prog('Opening the PDF…')
    await load(PDF + 'pdf.min.js')
    w.pdfjsLib.GlobalWorkerOptions.workerSrc = PDF + 'pdf.worker.min.js'
    const pdf = await w.pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise
    const out: string[] = []
    const max = Math.min(pdf.numPages, 200)
    for (let i = 1; i <= max; i++) {
      prog(`Reading page ${i} of ${pdf.numPages}…`)
      const c = await (await pdf.getPage(i)).getTextContent()
      out.push(c.items.map((it: any) => it.str + (it.hasEOL ? '\n' : ' ')).join(''))
    }
    return { text: out.join('\n\n') }
  }

  if (n.endsWith('.docx')) {
    prog('Opening the Word file…')
    await load(MAMMOTH)
    return { text: (await w.mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() })).value }
  }

  if (/\.html?$/.test(n)) {
    const doc = new DOMParser().parseFromString(await f.text(), 'text/html')
    doc.querySelectorAll('script,style,noscript,nav,footer').forEach(x => x.remove())
    return { text: (doc.body?.textContent || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n\n') }
  }

  if (/\.(txt|md|markdown|csv)$/.test(n)) return { text: await f.text() }

  throw new Error('That file type isn’t supported yet. Use PDF, Word, text or a screenshot. For PowerPoint, save it as a PDF first.')
}
