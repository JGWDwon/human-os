import fitz,sys,json
m=json.load(open('assets/map.json'))
for k,(title,book,pages) in enumerate(zip(['재무','재무','원가','원가'],sys.argv[1:],[486,591,183,384])):
 d=fitz.open(book)
 assert len(d)==pages
 refs={p for a in m[title].values() for p in ([i['page'] for i in a['obj']] if k%2 else a['pages'])}
 for p in sorted(refs):
  assert 1<=p<=pages
  pg=d[p-1];img=pg.get_pixmap(matrix=fitz.Matrix(.12,.12),colorspace=fitz.csGRAY)
  assert max(img.samples)>50 and min(img.samples)<248,(title,k,p)
 print(title,k,len(refs),'pages passed',flush=True)
