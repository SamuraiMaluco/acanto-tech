const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
test('scripts públicos têm sintaxe válida',()=>{for(const f of fs.readdirSync('public/js'))if(f.endsWith('.js'))new vm.Script(fs.readFileSync('public/js/'+f,'utf8'))});
test('arquivos originais essenciais e novas interfaces existem',()=>{for(const f of ['public/index.html','public/trocas.html','public/privacidade.html','public/css/styles.css','scripts/original-products.js','public/admin.html','public/reset.html'])assert.ok(fs.existsSync(f),f)});
