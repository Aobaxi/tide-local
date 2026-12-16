import io,sys,zipfile,json,xml.etree.ElementTree as ET
def read(kind,blob):
    if kind=='pdf':
        from pypdf import PdfReader
        pdf=PdfReader(io.BytesIO(blob))
        if pdf.is_encrypted: raise ValueError('PDF 已加密，请先使用未加密的版本。')
        parts=[]
        for i,page in enumerate(pdf.pages):
            text=(page.extract_text() or '').strip()
            if text:parts.append(f'第 {i+1} 页\n{text}')
            if sum(map(len,parts))>180000 or i>350:raise ValueError('这份 PDF 太长，请分章节导入。')
        if not parts: raise ValueError('没有读到文字，扫描件需要先识别文字。')
        return '\n\n'.join(parts)
    if kind=='docx':
        with zipfile.ZipFile(io.BytesIO(blob)) as z:
            if z.getinfo('word/document.xml').file_size>12000000:raise ValueError('文档过大，请拆分。')
            data=z.read('word/document.xml')
        if b'<!DOCTYPE' in data or b'<!ENTITY' in data: raise ValueError('不支持这种 Word 格式。')
        root=ET.fromstring(data)
        w='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
        return '\n'.join(''.join(t.text or '' for t in p.iter(w+'t')) for p in root.iter(w+'p'))
    if b'\x00' in blob[:1000]: raise ValueError('请选择纯文本或支持的文档。')
    try:return blob.decode('utf-8-sig')
    except UnicodeDecodeError:return blob.decode('gb18030')
try:
    content=read(sys.argv[1],sys.stdin.buffer.read()).strip()
    if not content:raise ValueError('文件中没有可读的正文。')
    if len(content)>180000:raise ValueError('文字超过 18 万字，请分段导入。')
    print(json.dumps(dict(text=content)))
except ModuleNotFoundError:
    print(json.dumps(dict(error='请先安装 requirements.txt 中的 PDF 读取依赖。')))
except Exception as e:
    print(json.dumps(dict(error=str(e) if type(e) is ValueError else '无法读取正文，请检查文档格式或粘贴文字。')))
