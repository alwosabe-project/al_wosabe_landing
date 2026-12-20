'use client';
import {formatSpecification,formatUnit,formatVariantOptions} from '@/lib/catalog-format';
import Image from 'next/image';
import {useState} from 'react';
import type {Product} from '@/lib/api';
import type {Locale} from '@/lib/locales';
import {AddToQuote} from './QuoteCart';
export function ProductDetails({product,locale}:{product:Product;locale:Locale}) {
  const ar=locale==='ar',variants=product.variants||[],[selected,setSelected]=useState(variants.length===1?variants[0].id:'');
  const variant=variants.find(v=>v.id===selected),specs={...product.specifications,...variant?.options,...variant?.specifications},image=variant?.image||product.mainImage;
  const [selections,setSelections]=useState<Record<string,string>>({});
  const groups=product.selectionOptions||[];
  const missing=groups.find(g=>g.required&&!selections[g.id]);
  function choose(id:string,value:string){
    const next={...selections};
    if(value)next[id]=value;else delete next[id];
    setSelections(next);
  }
  const compatibilities=(product.compatibilities||[]).filter(c=>!c.variantId||c.variantId===selected);
  return <div className="grid gap-10 lg:grid-cols-2"><div><div className="relative aspect-square overflow-hidden rounded-3xl bg-page">{image?<Image src={image.url} alt={product.name} fill priority sizes="(max-width:1024px) 100vw,600px" className="object-contain p-4"/>:<div className="grid h-full place-items-center">{ar?'لا توجد صورة':'No image'}</div>}</div><div className="mt-4 grid grid-cols-5 gap-3">{product.gallery?.map(g=><div key={g.id} className="relative aspect-square rounded-xl bg-page"><Image src={g.media.url} alt={product.name} fill sizes="120px" className="object-contain"/></div>)}</div></div>
    <div className="space-y-6">{product.modelNumber&&<p>{ar?'الموديل:':'Model:'} <bdi dir="ltr">{product.modelNumber}</bdi></p>}
      {variants.length>1&&<label className="block font-bold">{ar?'اختر اللون / المقاس / الصنف':'Choose color / size / variant'}<select className="mt-2 min-h-12 w-full rounded-xl border p-3" value={selected} onChange={e=>setSelected(e.target.value)}><option value="">{ar?'اختر الصنف أولًا':'Select a variant first'}</option>{variants.map(v=><option key={v.id} value={v.id}>{formatVariantOptions(v.options,product.attributeDefinitions,locale)} — {v.sku}</option>)}</select></label>}
      {!!Object.keys(specs).length&&<table className="w-full text-start"><caption className="mb-3 text-start text-xl font-bold">{ar?'المواصفات':'Specifications'}</caption><tbody>{Object.entries(specs).map(([key,value])=>{const a=product.attributeDefinitions?.find(a=>a.key===key);return <tr key={key} className="border-b"><th className="p-3 text-start">{a?(ar?a.labelAr:a.labelEn):key}</th><td className="p-3"><bdi dir="auto">{formatSpecification(value,a,locale)}</bdi></td></tr>;})}</tbody></table>}
      {variant&&<p dir="ltr">SKU: {variant.sku} {variant.manufacturerPartNumber&&` · MPN: ${variant.manufacturerPartNumber}`} · {formatUnit(variant.unit,locale)}</p>}
      <section><h2 className="text-lg font-bold">{ar?'التوافق الموثق':'Verified compatibility'}</h2>{compatibilities.length?<ul>{compatibilities.map((c,i)=><li key={i}>{c.vehicleModel.manufacturerName} <bdi>{c.vehicleModel.modelName}</bdi> {c.yearFrom??''}{c.yearTo?`–${c.yearTo}`:''} {ar?c.notesAr:c.notesEn}</li>)}</ul>:<p>{ar?'غير محدد — يرجى تأكيد التوافق معنا.':'Not specified — please confirm compatibility with us.'}</p>}</section>
      {!!product.extraSpecs?.length&&<dl className="divide-y divide-outline">{product.extraSpecs.map((f,i)=><div className="flex gap-4 py-3" key={i}><dt className="w-1/3 font-bold">{f[locale]}</dt><dd>{ar?f.valueAr:f.valueEn}</dd></div>)}</dl>}
      {groups.map(g=><fieldset className="my-5" key={g.id}>
        <legend className="mb-2 font-bold">{g[locale]} {g.required?'*':''}</legend>
        {g.type==='select'?<select value={selections[g.id]||''} onChange={e=>choose(g.id,e.target.value)} className="rounded-xl border border-outline bg-surface p-3">
          <option value="">{ar?'اختر':'Choose'}</option>
          {g.values.map(v=><option key={v.id} value={v.id}>{v[locale]}</option>)}
        </select>:<div className="flex flex-wrap gap-2">{g.values.map(v=>{
          const active=selections[g.id]===v.id;
          return <button key={v.id} type="button" aria-pressed={active} onClick={()=>choose(g.id,active&&!g.required?'':v.id)} className={`focus-ring inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 ${active?'border-brand ring-1 ring-brand':'border-outline'}`}>
            {g.type==='color'&&<span className="size-6 rounded-full border border-outline" style={{backgroundColor:v.hex}}/>}
            {v[locale]}{active?' ✓':''}</button>})}</div>}
      </fieldset>)}
      {missing?<p role="status">{ar?'يرجى اختيار ':'Please select '}{missing[locale]}</p>:variant?<AddToQuote selections={selections} key={variant.id+JSON.stringify(selections)} product={product} locale={locale} variant={variant}/>:<p role="status">{ar?'حدد الصنف قبل إضافته إلى طلب عرض السعر.':'Select a variant before adding it to your quote.'}</p>}
    </div>
  </div>;
}
