const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),Module=require('node:module'),ts=require('typescript');
const file=require('node:path').resolve(__dirname,'../src/lib/quote-cart.ts');
const compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const mod=new Module(file,module);mod._compile(compiled,file);
const {parseCart,cartKey,consumeCart,selectCartVariant}=mod.exports;
const productId='11111111-1111-4111-8111-111111111111',red='22222222-2222-4222-8222-222222222222',blue='33333333-3333-4333-8333-333333333333';
const item={productId,name:'Product',names:{ar:'منتج'},image:'',quantity:7};
test('v1 migration retains product and quantity with an unresolved variant',()=>{assert.deepEqual(parseCart(JSON.stringify([item])),[{...item,variantId:null}]);});
test('two colors of the same product remain independent cart rows',()=>{const rows=parseCart(JSON.stringify([{...item,variantId:red},{...item,variantId:blue,quantity:2}]));assert.equal(rows.length,2);assert.notEqual(cartKey(rows[0]),cartKey(rows[1]));assert.deepEqual(consumeCart(rows,[{...item,variantId:red,quantity:3}]).map(r=>r.quantity),[4,2]);});
test('successfully resolving a legacy choice preserves concurrent additions',()=>{const rows=selectCartVariant([{...item,variantId:null},{...item,variantId:red,quantity:2}],cartKey(item),{id:red,sku:'RED',options:{color:'red'},unit:'piece'});assert.equal(rows.length,1);assert.equal(rows[0].quantity,9);});
test('submission consumption retains quantities added while request was in flight',()=>{assert.equal(consumeCart([{...item,variantId:red,quantity:9}],[{...item,variantId:red,quantity:7}])[0].quantity,2);});
test('corrupt and invalid cart rows are ignored without inventing choices',()=>{assert.deepEqual(parseCart('{broken'),[]);assert.deepEqual(parseCart(JSON.stringify([{...item,quantity:0},{...item,variantId:'bad'}])),[]);});

const formatterFile=require('node:path').resolve(__dirname,'../src/lib/catalog-format.ts');
const formatterModule=new Module(formatterFile,module);formatterModule._compile(ts.transpileModule(fs.readFileSync(formatterFile,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,formatterFile);
const {formatUnit,formatCatalogValue,formatVariantOptions,formatSpecification}=formatterModule.exports;
test('canonical values display bilingual labels and units without changing stored codes',()=>{const definition={key:'color',labelAr:'اللون',labelEn:'Color',optionLabels:{blue:{ar:'أزرق',en:'Blue'}}};const raw={color:'blue'};assert.equal(formatVariantOptions(raw,[definition],'ar'),'اللون: أزرق');assert.equal(formatVariantOptions(raw,[definition],'en'),'Color: Blue');assert.deepEqual(raw,{color:'blue'});assert.equal(formatUnit('piece','ar'),'قطعة');assert.equal(formatUnit('set','ar'),'طقم');assert.equal(formatUnit('pair','en'),'Pair');assert.equal(formatSpecification(16,{key:'rim_diameter',unit:'in'},'ar'),'16 بوصة');});
test('options use definition order and meaningful labels rather than object insertion order',()=>{const definitions=[{key:'color',labelAr:'اللون',sortOrder:2},{key:'position',labelAr:'الموضع',sortOrder:1}];assert.equal(formatVariantOptions({color:'red',position:'front'},definitions,'ar'),'الموضع: أمامي / اللون: أحمر');});
test('legacy and unknown values have safe metadata-free fallbacks',()=>{assert.equal(formatVariantOptions({color:'lime_green'},undefined,'ar'),'اللون: أخضر ليموني');assert.equal(formatCatalogValue('aluminum',{key:'material'},'ar'),'ألمنيوم');assert.equal(formatCatalogValue('unknown',{key:'material'},'ar'),'unknown');assert.equal(formatCatalogValue(false,undefined,'ar'),'لا');assert.equal(formatCatalogValue(true,undefined,'en'),'Yes');assert.equal(formatUnit('custom','ar'),'custom');assert.equal(formatCatalogValue(null,undefined,'ar'),'');assert.equal(formatCatalogValue('prototype',{key:'constructor'},'ar'),'prototype');});

test('localized product metadata follows live facts with no synthetic brand',()=>{
  const path=require('node:path').resolve(__dirname,'../src/lib/catalog-description.ts');
  const m=new Module(path,module);
  m._compile(ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,path);
  const describe=m.exports.productDescription, product={name:'إطار',brand:null,primaryCategory:{name:'عجلات'}};
  assert.match(describe(product,'ar'),/إطار · عجلات/);
  assert.equal(describe({...product,shortDescription:'<b>Short</b>',description:'Long'},'en'),'Short');
  assert.equal(describe({...product,seoDescription:'Custom',shortDescription:'Short'},'en'),'Custom');
  assert.match(describe({...product,name:'New',brand:{name:'Brand'}},'en'),/New · عجلات · Brand/);
});

test('same SKU preserves separate quantities per selection, independent of key order',()=>{
 const a={...item,variantId:red,selections:{color:'red',size:'s'}};
 const b={...a,selections:{size:'s',color:'blue'}};
 assert.equal(cartKey(a),cartKey({...a,selections:{size:'s',color:'red'}}));
 const lines=parseCart(JSON.stringify([a,b]));
 assert.equal(lines.length,2);
 assert.deepEqual(consumeCart(lines,[a]),[b]);
 assert.equal(cartKey({...item,selections:{}}),cartKey(item));
});
