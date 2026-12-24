import React,{useState,useEffect,useRef} from 'react'
import {normalize} from './model.js'
import Cup from './CentralCup.jsx'
import './central-menu.css'

const sameData=(a,b)=>{
 if(a===b)return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&sameData(a[k],b[k]))
}
const sizes=['M','L','XL'],sugars=['100%','70%','50%','30%','0%'],iceLevels=[...sugars,'Đá riêng']
const statuses={active:'Đang bán',paused:'Tạm ngưng',hidden:'Đã ẩn'}
const money=v=>v==null?'—':v.toLocaleString('vi-VN')+'đ'
const date=v=>new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'})
const change=(a,v)=>a.includes(v)?a.filter(x=>x!==v):[...a,v]
function move(list,i,to){
 const a=[...list];a.splice(to,0,...a.splice(i,1));return a
}
function MenuLog({api}){
 const [list,set]=useState(null),[error,fail]=useState('')
 useEffect(()=>{api.orderLog().then(set).catch(e=>fail(e.message))},[api])
 return <div className="wa-dialog-body">
 {error?<p role="alert">{error}</p>:!list?'Đang tải…':list.map(r=><div className="mt-row" key={r.version}><b>Bản {r.version}</b><div className="mt-grow">{r.summary}<div className="audit-muted">{r.actor||'Hệ thống'} · {date(r.changed_at)}</div></div></div>)}
 </div>
}
function Price({value,onChange,min=0,label}){
 return <input type="number" aria-label={label} min={min} max="9999999" step="1" required inputMode="numeric" value={value??''} onChange={e=>onChange(e.target.value===''?'':Number(e.target.value))}/>
}
function Checks({title,list,values,onChange}){
 return <div className="mt-levels"><b>{title}</b><div className="mt-flex">{list.map(x=><label key={x}><input type="checkbox" checked={values.includes(x)} onChange={()=>onChange(change(values,x))}/>{x}</label>)}</div></div>
}
function Product({d,p,patch,stores,upload,preview,size,setSize,read}){
 const removed=useRef({})
 const o=p.options[size],enabled=sizes.filter(k=>p.prices[k]!=null)
 const option=update=>patch({...p,options:{...p.options,[size]:{...o,...update}}})
 function toggle(k){
  const prices={...p.prices},options={...p.options}
  if(prices[k]!=null){
   if(enabled.length===1)return
   removed.current[k]={price:prices[k],options:options[k]}
   delete prices[k];delete options[k];if(size===k)setSize(Object.keys(prices)[0])
   }else{
   prices[k]=removed.current[k]?.price??''
   options[k]=removed.current[k]?.options??structuredClone(o)
   setSize(k)
  }
  patch({...p,prices,options})
 }
 const opts=d.toppings.map((t,i)=>({...t,i})).sort((a,b)=>a.price-b.price||a.i-b.i)
 return <>
 <div className="mt-product"><div><Cup item={{...p,image:preview||p.image}}/>
 <label className="mt-file">Đổi ảnh<input type="file" accept="image/webp,image/jpeg,image/png" onChange={e=>upload(e.target.files[0])}/></label>
 {(p.image||preview)&&<button type="button" className="mt-link" onClick={()=>{upload(null);patch({...p,image:''})}}>Dùng ảnh gốc</button>}</div>
 <div className="mt-grid">
  <label className="mt-wide">Tên món<input value={p.name} required maxLength={110} onChange={e=>patch({...p,name:e.target.value})}/></label>
  <label>Nhóm món<select value={p.group} onChange={e=>patch({...p,group:e.target.value})}>{d.groups.map(g=><option key={g}>{g}</option>)}</select></label>
  <label>Trạng thái<select value={p.status} onChange={e=>patch({...p,status:e.target.value})}>{Object.entries(statuses).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
  <label className="mt-wide">Topping có sẵn<input maxLength={240} placeholder="Để trống nếu chưa có thông tin" value={p.included} onChange={e=>patch({...p,included:e.target.value})}/></label>
 </div></div>
 <h3>Kích cỡ và giá bán (đ)</h3>
 <div className="mt-sizes">{sizes.map(k=><div key={k}>
 <label><input type="checkbox" checked={enabled.includes(k)} disabled={enabled.length===1&&size===k} onChange={()=>toggle(k)}/>Size {k}</label>
 {enabled.includes(k)?<Price min={1} label={'Giá size '+k} value={p.prices[k]} onChange={v=>patch({...p,prices:{...p.prices,[k]:v}})}/>:<span className="audit-muted">Không bán</span>}
 </div>)}</div>
 <div className="mt-line"><h3>Tùy chọn theo size</h3>
 {!read&&<div className="mt-flex">{enabled.map(k=><button type="button" className="audit-btn" key={k} aria-pressed={size===k} onClick={()=>setSize(k)}>Size {k}</button>)}</div>}{read&&<b>Size {size}</b>}</div>
 <Checks title="Đường" list={sugars} values={o.sugar} onChange={sugar=>option({sugar})}/>
 {!o.sugar.length&&<div className="audit-muted">Công thức cố định, khách không chọn đường.</div>}
 <Checks title="Đá" list={iceLevels} values={o.ice} onChange={ice=>option({ice})}/>
 {!o.ice.length&&<span role="alert">Chọn ít nhất một mức đá.</span>}
 <div className="mt-line"><h3>Topping mua thêm · {o.top.length}</h3><label className="mt-limit">Tối đa <input type="number" required min={1} max={30} value={o.limit} onChange={e=>option({limit:e.target.value===''?'':+e.target.value})}/> loại</label></div>
 <div className="mt-grid mt-toppings">{opts.map(t=><label key={t.name}><input type="checkbox" checked={o.top.includes(t.name)} onChange={()=>option({top:change(o.top,t.name)})}/>{t.name}{!t.active&&' (tạm ngưng)'}<small>{money(t.price)}</small></label>)}</div>
 <h3>Tạm ngưng riêng tại cửa hàng</h3>
 <div className="mt-flex">{stores.map(r=><label key={r.id}><input type="checkbox" checked={p.paused.includes(r.id)} onChange={()=>patch({...p,paused:change(p.paused,r.id)})}/>{r.data.name}</label>)}</div>
 </>
}

function ManageGroups({data:d,set,labels,rename}){
 const [next,input]=useState('')
 const exists=key=>d.groups.some(g=>normalize(g)===normalize(key)||normalize(labels.get(g)??g)===normalize(key))
 return <><p className="audit-muted">Đặc biệt luôn đứng đầu. Để sắp xếp món, chọn nhóm ở bộ lọc bên ngoài rồi bấm “Sắp xếp món”.</p>
 {d.groups.map((g,i)=><div className="mt-row" key={i}>
  <input className="mt-grow" aria-label={'Nhóm '+(i+1)} required value={labels.get(g)??g} maxLength={60} disabled={!i} onChange={e=>rename(new Map(labels).set(g,e.target.value))}/>
  <span>{d.products.filter(x=>x.group===g).length} món</span>
  <button type="button" className="audit-btn" aria-label={'Đưa lên '+g} disabled={i<2} onClick={()=>set({...d,groups:move(d.groups,i,i-1)})}>↑</button>
  <button type="button" className="audit-btn" aria-label={'Đưa xuống '+g} disabled={!i||i===d.groups.length-1} onClick={()=>set({...d,groups:move(d.groups,i,i+1)})}>↓</button>
  {i>0&&!d.products.some(x=>x.group===g)&&d.banner?.group!==g&&<button type="button" className="audit-btn" onClick={()=>{const copy=new Map(labels);copy.delete(g);rename(copy);set({...d,groups:d.groups.filter(x=>x!==g)})}}>Bỏ</button>}
 </div>)}
 <div className="mt-row"><input className="mt-grow" aria-label="Tên nhóm mới" placeholder="Tên nhóm mới" maxLength={60} value={next} onChange={e=>input(e.target.value)}/><button type="button" className="audit-btn" disabled={!next.trim()||exists(next)} onClick={()=>{set({...d,groups:[...d.groups,next.trim()]});input('')}}>Thêm nhóm</button></div>
 </>
}

function Toppings({data:d,set}){
 const [next,input]=useState('')
 const [order]=useState(()=>new Map([...d.toppings].sort((a,b)=>a.price-b.price).map((t,i)=>[t.name,i])))
 const items=[...d.toppings].sort((a,b)=>(order.get(a.name)??order.size)-(order.get(b.name)??order.size))
 const patch=(t,x)=>set({...d,toppings:d.toppings.map(a=>a===t?{...a,...x}:a)})
 return <><p className="audit-muted">Giá áp dụng cho tất cả món dùng topping này. Chọn topping cho từng size trong phần sửa món.</p>
 {items.map(t=><div className="mt-row mt-top" key={t.name}><label className="mt-grow"><input type="checkbox" checked={t.active} onChange={e=>patch(t,{active:e.target.checked})}/>{t.name}</label>
 <Price label={'Giá '+t.name} value={t.price} onChange={price=>patch(t,{price})}/> đ</div>)}
 <div className="mt-row"><input className="mt-grow" placeholder="Tên topping mới" aria-label="Tên topping mới" maxLength={65} value={next} onChange={e=>input(e.target.value)}/><button className="audit-btn" type="button" disabled={!next.trim()||d.toppings.some(t=>normalize(t.name)===normalize(next))} onClick={()=>{set({...d,toppings:[...d.toppings,{name:next.trim(),price:'',active:true}]});input('')}}>Thêm topping</button></div></>
}

async function optimize(file,width){
 if(!['image/webp','image/png','image/jpeg'].includes(file.type)||file.size>12*1024*1024)throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 12 MB.')
 const img=await createImageBitmap(file)
 try{
  const s=Math.min(1,width/Math.max(img.width,img.height)),canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(img.width*s));canvas.height=Math.max(1,Math.round(img.height*s))
  canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
  const blob=await new Promise(r=>canvas.toBlob(r,'image/webp',.9))
  if(!blob)throw Error('Không thể xử lý ảnh.')
  return blob
 }finally{img.close()}
}

const headings={groups:'Nhóm món',top:'Topping mua thêm',banner:'Banner trên trang chọn món',sort:'Sắp xếp món',log:'Lịch sử menu Miền Trung'}
function Edit({api,row,edit,editable,stores,Dialog,close,saved}){
 const [data,set]=useState(()=>structuredClone(row.data)),[busy,working]=useState(false),[error,fail]=useState(''),[file,upload]=useState(null),[preview,show]=useState('')
 const [labels,rename]=useState(()=>new Map())
 useEffect(()=>{if(!file){show('');return}const url=URL.createObjectURL(file);show(url);return()=>URL.revokeObjectURL(url)},[file])
 const {kind,id,group}=edit
 const p=data.products.find(x=>x.id===id)
 const [size,setSize]=useState(()=>sizes.find(k=>p?.prices[k]!=null))
 const patch=item=>set({...data,products:data.products.map(x=>x.id===id?item:x)})
 const read=!editable||kind==='log'
 const dirty=!!file||data.groups.some(g=>labels.has(g)&&labels.get(g).trim()!==g)||!sameData(data,row.data)
 function quit(){if(!busy&&(read||!dirty||window.confirm('Bỏ các thay đổi chưa lưu?')))close()}
 const options=data.groups.filter(g=>g!=='Đặc biệt')
 const banner=data.banner||{title:'',group:options[0],image:''}
 function changeBanner(v){set({...data,banner:{...banner,...v}})}
 const groupRows=data.products.filter(x=>x.group===group)
 function shift(i,step){const a=move(groupRows,i,i+step);let j=0;set({...data,products:data.products.map(x=>x.group===group?a[j++]:x)})}
 async function save(e){
  e.preventDefault()
  if(read||busy||!dirty)return
  working(true);fail('')
  try{
   const d=structuredClone(data)
   const item=d.products.find(x=>x.id===id)
   if(kind==='item'){
    item.name=item.name.trim()
    if(!item.name||d.products.some(x=>x.id!==id&&normalize(x.name)===normalize(item.name)))throw Error('Tên món đang trống hoặc trùng với món khác.')
    for(const k of Object.keys(item.prices)){
     if(!item.options[k].ice.length)throw Error('Chọn mức đá cho size '+k+'.')
     if(!(item.options[k].limit>=1&&item.options[k].limit<=30))throw Error('Kiểm tra giới hạn topping size '+k+'.')
    }
   }
   if(kind==='groups'){
    const label=g=>(labels.get(g)??g).trim()
    d.groups=d.groups.map(label)
    d.products=d.products.map(p=>({...p,group:label(p.group)}))
    if(d.banner)d.banner.group=label(d.banner.group)
   }
   if(kind==='groups'&&(new Set(d.groups.map(normalize)).size!==d.groups.length||d.groups.some(x=>!x.trim())))throw Error('Tên nhóm không được để trống hoặc trùng nhau.')
   if(kind==='banner'&&d.banner&&(!d.banner.title.trim()||(!file&&!d.banner.image)))throw Error('Cần có ảnh và tiêu đề banner.')
   if(file){
    const dest=kind==='item'?item:d.banner
    dest.image=await api.upload(await optimize(file,item?640:1440),'central')
   }
   if(sameData(d,row.data)){close();return}
   saved(await api.saveOrderMenu(row.version,d))
  }catch(e){fail(e.message);working(false)}
 }
 return <Dialog title={headings[kind]||(edit.newItem?'Thêm món':(editable?'Sửa món':'Chi tiết món'))+' · Miền Trung'} busy={busy} onClose={quit} className="mt-dialog">
 {kind==='log'?<MenuLog api={api}/>:<form onSubmit={save}>
 {kind==='item'&&read&&<div className="mt-flex" style={{padding:'14px 20px 0'}}>Xem tùy chọn {sizes.filter(k=>p.prices[k]!=null).map(k=><button type="button" className="audit-btn" key={k} aria-pressed={size===k} onClick={()=>setSize(k)}>Size {k}</button>)}</div>}
 <fieldset className="wa-dialog-body mt-form" disabled={read||busy}>
 {kind==='item'&&<Product {...{p,patch,stores,upload,preview,size,setSize,read}} d={data}/>}
 {kind==='groups'&&<ManageGroups data={data} set={set} labels={labels} rename={rename}/>}
 {kind==='top'&&<Toppings data={data} set={set}/>}
 {kind==='sort'&&<><h3>{group}</h3>{groupRows.map((x,i)=><div className="mt-row" key={x.id}><span className="mt-grow">{i+1}. {x.name}</span>{[-1,1].map(n=><button className="audit-btn" type="button" key={n} disabled={!groupRows[i+n]} aria-label={(n===1?'Đưa xuống ':'Đưa lên ')+x.name} onClick={()=>shift(i,n)}>{n===1?'↓':'↑'}</button>)}</div>)}</>}
 {kind==='banner'&&<><h3>Chiến dịch đang hiển thị</h3>
 <label><input type="checkbox" checked={!!data.banner} onChange={e=>{upload(null);set({...data,banner:e.target.checked?banner:null})}}/>Hiện banner</label>
 {data.banner&&<div className="mt-grid"><label>Tiêu đề<input value={banner.title} required maxLength={90} onChange={e=>changeBanner({title:e.target.value})}/></label>
 <label>Chuyển đến nhóm<select value={banner.group} onChange={e=>changeBanner({group:e.target.value})}>{options.map(g=><option key={g}>{g}</option>)}</select></label>
 <label className="mt-wide">Ảnh banner<input type="file" accept="image/webp,image/jpeg,image/png" onChange={e=>upload(e.target.files[0])}/></label>
 {(preview||banner.image)&&<img className="mt-wide" style={{maxWidth:'100%'}} src={preview||banner.image} alt="Xem trước banner"/>}</div>}</>}
 </fieldset>
 <footer className="wa-footer">
 {error?<span role="alert">{error}</span>:<span className="audit-muted">{read?'Chỉ xem':dirty?'Lưu để áp dụng cho menu đặt hàng Miền Trung.':'Chưa có thay đổi'}</span>}
 <button type="button" disabled={busy} className="audit-btn" onClick={quit}>{read?'Đóng':'Hủy'}</button>
 {!read&&<button type="submit" disabled={!dirty||busy} className="audit-btn primary">{busy?'Đang lưu…':'Lưu thay đổi'}</button>}
 </footer></form>}</Dialog>
}

export default function CentralMenu({api,editable,rows,Dialog}){
 const [row,put]=useState(null),[edit,open]=useState(null),[error,fail]=useState(''),[notice,say]=useState(''),[group,filter]=useState(''),[q,search]=useState('')
 const stores=rows.filter(r=>r.data.visible&&r.data.menu_group==='central')
 const request=useRef(0)
 function load(){
   const seq=++request.current
   put(null);fail('');say('')
   api.orderMenu().then(data=>{if(seq===request.current)put(data)}).catch(e=>{if(seq===request.current)fail(e.message)})
 }
 useEffect(()=>{load();return()=>{++request.current}},[api])
 if(error)return <div className="audit-empty" role="alert">Chưa tải được menu. {error} <button className="audit-btn" onClick={load}>Thử lại</button></div>
 if(!row)return <p role="status">Đang tải menu Miền Trung…</p>
 const d=row.data,selected=group&&d.groups.includes(group)?group:''
 const groups=d.groups.filter(g=>!selected||g===selected)
 const products=groups.flatMap(g=>d.products.filter(p=>p.group===g&&normalize(p.name+' '+p.included).includes(normalize(q))))
 function add(){
  const id=Math.max(...d.products.map(p=>p.id))+1
  const p={id,name:'',image:'',included:'',group:selected||d.groups.find(g=>g!=='Đặc biệt')||d.groups[0],prices:{M:''},options:{M:{sugar:['100%','50%','0%'],ice:['100%','50%','0%','Đá riêng'],top:[],limit:10,noteMax:50}},status:'active',paused:[]}
  open({kind:'item',id,newItem:p})
 }
 return <div className="mt-menu">
 <div className="mt-line"><div><h1>Menu Miền Trung</h1>
 <span className="audit-muted">{d.products.length} món · {d.groups.length} nhóm · {stores.length} cửa hàng</span></div>
 <div className="mt-flex">
 {['groups','top','banner','log'].map((kind,i)=><button key={kind} className="audit-btn" onClick={()=>open({kind})}>{['Nhóm món','Topping','Banner','Lịch sử'][i]}</button>)}
 {editable&&<button className="audit-btn primary" onClick={add}>+ Thêm món</button>}</div></div>
 {notice&&<div role="status" className="audit-message success">{notice}</div>}
 <div className="mt-filters">
 <input type="search" placeholder="Tìm món, topping có sẵn…" aria-label="Tìm món" value={q} onChange={e=>search(e.target.value)}/>
 <select aria-label="Lọc nhóm món" value={selected} onChange={e=>filter(e.target.value)}><option value="">Tất cả nhóm</option>{d.groups.map(g=><option key={g}>{g}</option>)}</select>
 {selected&&editable&&<button className="audit-btn" onClick={()=>open({kind:'sort',group:selected})}>Sắp xếp món</button>}
 <span className="audit-muted">{products.length} / {d.products.length} món</span>
 <button className="mt-link" title="Tải lại menu" onClick={load}>↻ {date(row.updated_at)}</button>
 </div>
 {!products.length?<div className="audit-empty">Không tìm thấy món. <button className="audit-btn" onClick={()=>{search('');filter('')}}>Xóa bộ lọc</button></div>:
 <div className="mt-scroll"><table className="audit-table"><thead><tr><th>Món / Topping có sẵn</th><th>Nhóm</th>{sizes.map(k=><th key={k}>Size {k}</th>)}<th>Trạng thái</th><th></th></tr></thead>
 <tbody>{products.map(p=><tr key={p.id}>
 <td><button className="mt-identity" onClick={()=>open({kind:'item',id:p.id})}><Cup item={p}/><span>{p.name}{p.included&&<small>{p.included}</small>}<small className="mt-mobile">{p.group} · {sizes.filter(k=>p.prices[k]).map(k=>k+' '+money(p.prices[k])).join(' · ')}</small></span></button></td>
 <td><span className={'mt-group g'+(d.groups.indexOf(p.group)%6)}>{p.group}</span></td>
 {sizes.map(k=><td key={k}>{money(p.prices[k])}</td>)}
 <td><span className={'mt-state '+p.status}>{statuses[p.status]}</span>{p.status==='active'&&p.paused.length>0&&<small>Ngưng tại {p.paused.length} cửa hàng</small>}</td>
 <td><button className="audit-btn" aria-label={(editable?'Sửa ':'Xem ')+p.name} onClick={()=>open({kind:'item',id:p.id})}>{editable?'Sửa':'Xem'}</button></td>
 </tr>)}</tbody></table></div>}
 {edit&&<Edit {...{api,editable,edit,stores,Dialog}} row={edit.newItem?{...row,data:{...d,products:[...d.products,edit.newItem]}}:row}
 close={()=>open(null)} saved={v=>{put(v);open(null);say('Đã cập nhật menu Miền Trung · Bản '+v.version);if(edit.kind==='groups'||edit.newItem){search('');filter('')}}}/>}
 </div>
}
