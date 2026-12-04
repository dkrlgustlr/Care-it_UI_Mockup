/** Pure table layout operations. Cell payloads remain attached to their IDs. */
function validate(grid){
 const ids=new Set(),map=Array.from({length:grid.rows},()=>Array(grid.cols).fill(null));
 for(const cell of grid.cells){
  if(ids.has(cell.id)||!Number.isInteger(cell.row)||!Number.isInteger(cell.col)||!Number.isInteger(cell.rowspan)||!Number.isInteger(cell.colspan)||cell.row<0||cell.col<0||cell.rowspan<1||cell.colspan<1||cell.row+cell.rowspan>grid.rows||cell.col+cell.colspan>grid.cols)throw Error('Invalid table cell');
  ids.add(cell.id);for(let r=cell.row;r<cell.row+cell.rowspan;r++)for(let c=cell.col;c<cell.col+cell.colspan;c++){if(map[r][c])throw Error('Overlapping cells');map[r][c]=cell.id;}
 }
 if(map.some(row=>row.some(cell=>!cell)))throw Error('Table has gaps');return map;
}
function copy(grid){return structuredClone(grid)}
// Geometry stores references only; the actual IEP values remain in their original fields.
function fromGroups(groups){
 const cells=[];let row=0;
 for(const group of groups){
  const start=row;let pending=null;
  const finish=()=>{if(!pending)return;cells.push({id:`label:${pending.id}`,kind:'label',ref:pending.id,row,col:1,rowspan:1,colspan:1},{id:`value:${pending.id}`,kind:'value',ref:pending.id,row,col:2,rowspan:1,colspan:3});row++;pending=null;};
  for(const field of group.fields){
   if(field.wide){finish();cells.push({id:`label:${field.id}`,kind:'label',ref:field.id,row,col:1,rowspan:1,colspan:1},{id:`value:${field.id}`,kind:'value',ref:field.id,row,col:2,rowspan:1,colspan:3});row++;}
   else if(!pending)pending=field;
   else{cells.push({id:`label:${pending.id}`,kind:'label',ref:pending.id,row,col:1,rowspan:1,colspan:1},{id:`value:${pending.id}`,kind:'value',ref:pending.id,row,col:2,rowspan:1,colspan:1},{id:`label:${field.id}`,kind:'label',ref:field.id,row,col:3,rowspan:1,colspan:1},{id:`value:${field.id}`,kind:'value',ref:field.id,row,col:4,rowspan:1,colspan:1});row++;pending=null;}
  }
  finish();if(row>start)cells.push({id:`group:${group.id}`,kind:'group',ref:group.id,row:start,col:0,rowspan:row-start,colspan:1});
 }
 if(!row)throw Error('Table has no fields');const layout={rows:row,cols:5,cells};validate(layout);return layout;
}
function fresh(id,row,col){return {id,row,col,rowspan:1,colspan:1,kind:'blank'}}
function insert(grid,axis,index,newId){
 const out=copy(grid),size=axis==='row'?'rows':'cols',pos=axis==='row'?'row':'col',span=axis==='row'?'rowspan':'colspan';if(!Number.isInteger(index)||index<0||index>out[size])throw Error('Invalid insertion');validate(out);
 const shift=(cell,delta)=>{cell[pos]+=delta;if(cell.merged)cell.merged.forEach(part=>shift(part,delta));};
 const expand=cell=>{if(!cell.merged)return;for(const part of cell.merged){if(part[pos]<index&&part[pos]+part[span]>index){part[span]++;expand(part);}else if(part[pos]>=index)shift(part,1);}const covered=(r,c)=>cell.merged.some(part=>part.row<=r&&r<part.row+part.rowspan&&part.col<=c&&c<part.col+part.colspan);if(axis==='row'){for(let c=cell.col;c<cell.col+cell.colspan;c++)if(!covered(index,c))cell.merged.push(fresh(newId(),index,c));}else{for(let r=cell.row;r<cell.row+cell.rowspan;r++)if(!covered(r,index))cell.merged.push(fresh(newId(),r,index));}};
 for(const cell of out.cells){if(cell[pos]<index&&cell[pos]+cell[span]>index){cell[span]++;expand(cell);}else if(cell[pos]>=index)shift(cell,1);}out[size]++;
 const occupied=Array.from({length:out.rows},()=>Array(out.cols).fill(false));for(const cell of out.cells)for(let r=cell.row;r<cell.row+cell.rowspan;r++)for(let c=cell.col;c<cell.col+cell.colspan;c++)occupied[r][c]=true;
 for(let r=0;r<out.rows;r++)for(let c=0;c<out.cols;c++)if(!occupied[r][c])out.cells.push(fresh(newId(),r,c));validate(out);return out;
}
function remove(grid,axis,index){
 const out=copy(grid),size=axis==='row'?'rows':'cols',pos=axis==='row'?'row':'col',span=axis==='row'?'rowspan':'colspan';validate(out);if(out[size]<=1||!Number.isInteger(index)||index<0||index>=out[size])throw Error('Invalid deletion');
 const shift=cell=>{cell[pos]--;if(cell.merged)cell.merged.forEach(shift);};
 out.archived ||= [];const reduce=cell=>{if(cell[pos]>index)shift(cell);else if(cell[pos]<=index&&cell[pos]+cell[span]>index){if(cell[span]>1){cell[span]--;if(cell.merged)cell.merged=cell.merged.filter(reduce);}else{out.archived.push(cell);return false;}}return true;};out.cells=out.cells.filter(reduce);out[size]--;validate(out);return out;
}
function merge(grid,top,left,bottom,right){
 const out=copy(grid);validate(out);if(top<0||left<0||bottom>=out.rows||right>=out.cols||top>bottom||left>right)throw Error('Invalid selection');
 const cells=out.cells.filter(c=>c.row<=bottom&&c.row+c.rowspan>top&&c.col<=right&&c.col+c.colspan>left);
 if(cells.length<2||cells.some(c=>c.row<top||c.col<left||c.row+c.rowspan>bottom+1||c.col+c.colspan>right+1))throw Error('Selection must include complete cells');
 const anchor=cells.find(c=>c.row===top&&c.col===left);anchor.merged=cells.map(copy);anchor.rowspan=bottom-top+1;anchor.colspan=right-left+1;out.cells=out.cells.filter(c=>c===anchor||!cells.includes(c));validate(out);return out;
}
// Read the pieces as one editable text while preserving their original field references.
function parts(cell){return cell.merged?cell.merged.flatMap(parts):[cell];}
function mergedText(cell,read){return parts(cell).map(read).filter(value=>String(value??'').trim()).join(' ');}
function split(grid,id){
 const out=copy(grid);validate(out);const cell=out.cells.find(c=>c.id===id);if(!cell)throw Error('Cell cannot be split');
 if(!cell.merged){if(cell.rowspan===1&&cell.colspan===1)throw Error('Cell cannot be split');const blanks=[];for(let r=cell.row;r<cell.row+cell.rowspan;r++)for(let c=cell.col;c<cell.col+cell.colspan;c++)if(r!==cell.row||c!==cell.col)blanks.push(fresh(`split-${cell.id}-${r}-${c}`,r,c));cell.rowspan=1;cell.colspan=1;out.cells.push(...blanks);validate(out);return out;}
 const restored=cell.merged.map(copy),first=restored.find(item=>item.id===cell.id);
 if(first)for(const [key,value] of Object.entries(cell))if(!['row','col','rowspan','colspan','merged'].includes(key))first[key]=copy(value);
 out.cells.splice(out.cells.indexOf(cell),1,...restored);validate(out);return out;
}
module.exports={validate,fromGroups,insert,remove,merge,split,parts,mergedText};
