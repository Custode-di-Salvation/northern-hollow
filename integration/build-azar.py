from pathlib import Path
import base64,re,shutil
h=Path(__file__).resolve().parents[1]
a=h/'private/azar'
for f in ['wallet-d1.mjs','wallet-d1.sql','games.js','poker.js','salon.js','shared-d1.mjs','shared-d1.sql']:
 shutil.copy(a/f,f)
def data(f,m):
 return 'data:'+m+';base64,'+base64.b64encode(f.read_bytes()).decode()
icon=data(h/'_site/img/favicon.svg','image/svg+xml')
css=(h/'_site/css/hollow.css').read_text()+(a/'table.css').read_text()
css=re.sub(r'url\(/fonts/([^)]+)\)',lambda m:'url('+data(h/'_site/fonts'/m[1],'font/woff2')+')',css).replace('/img/favicon.svg',icon)
js=(a/'table.js').read_text()
js=js[:js.index('const forumOrigin')] + '''const hotelUser=Number(location.hash.slice(1)),boundViewer=hotelUser;
const hotelOrigin=new URL(document.referrer).origin;
function backToHotel(){parent.postMessage({azarExit:true}, hotelOrigin)}
new ResizeObserver(()=>parent.postMessage({azarHeight:Math.ceil(document.body.getBoundingClientRect().height)+2}, hotelOrigin)).observe(document.body);
''' +js[js.index('function clearIdentity'):]
js=js.replace('viewer: await forumViewer(),','user:hotelUser,').replace('proof: await silentProof(),','')
page=(a/'tables.html').read_text()
page=page[:page.index('<link rel="icon"')]+'<style>'+css+'</style>'+page[page.index('</head>'):]
page=page.replace('/members/azar/photo/5/1280',data(h/'private/azar6-1280.webp','image/webp')).replace('href="/members/azar/"','href="#" onclick="backToHotel();return false"').replace('<span>El Azar</span>','<span>El Azar</span>').replace('href="/"','href="#" onclick="backToHotel();return false"')
page=page.replace('Portafoglio di prova','Portafoglio').replace('</body>','<script>'+js+'</script></body>')
Path('azar.html').write_text(page)
page=re.sub(r'<input\s+id="name"[^>]*>','<select id="name" required></select>',page)
page=page.replace('.counter input {','.counter input,.counter select {')
page=page.replace('  if (state.linked) {','''  if (state.linked) {
    const choices=state.names.filter(n=>!state.seats.some(s=>s.name.toLowerCase()===n.toLowerCase()))
    const previous=$("name").value
    $("name").replaceChildren(...choices.map(n=>new Option(n,n,false,n===previous)))
    $("add").hidden=!choices.length
    if(!choices.length&&!p)warn("Nessun nominativo disponibile.")
''')
Path('azar.html').write_text(page)
