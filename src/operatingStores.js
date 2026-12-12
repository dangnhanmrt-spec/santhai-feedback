// Display scope only. Do not change original feedback, inspections or website publishing flags.
const retiredIds=new Set(['mauthan','phuahoa','tanchau','giarai','anchau','codo','giongrieng','tambinh','lapvo','myluong','dinhtienhoang']);
const retiredNames=new Set(['Mậu Thân','Phú Hoà','Phú Hòa','Tân Châu','Giá Rai','An Châu','Cờ Đỏ','Cờ Đỏ 1','Cờ Đỏ 2','Giồng Riềng','Tam Bình','Mỹ Luông','Lấp Vò','Tháp Mười','Cần Đước','Rạch Giá 3']);
export function operatingStore(row){
  const id=row.internal_store_id||row.current_store_id||row.id;
  return !retiredIds.has(id)&&!retiredNames.has((row.data?.name||row.name||'').trim())&&!row.historical_only;
}
