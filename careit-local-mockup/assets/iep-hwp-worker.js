// On-demand download only. A4 dimensions are in HWP units (1/7200 inch).
import init, {HwpDocument} from './rhwp/rhwp.js';

function layout(doc,tables){
  const count=doc.getParagraphCount(0),pairs=[],indices=[];
  let next=0;
  doc.beginBatch();
  try{
    for(let i=0;i<count&&next<tables.length;i++){
      let cells;
      try{cells=JSON.parse(doc.getTableDimensions(0,i,0)).cellCount;}catch{continue;}
      if(!cells)continue;
      indices.push(i);
      const {header,center,sizes,heading}=tables[next++];
      doc.setTableProperties(0,i,0,JSON.stringify({pageBreak:1,outerBottom:720,paddingTop:280,paddingBottom:280,fillType:'none'}));
      for(const index of header)if(index<cells)doc.setCellProperties(0,i,0,index,JSON.stringify({fillType:'solid',fillColor:'#edf2f4'}));
      for(const index of header)if(index<cells)doc.applyParaFormatInCell(0,i,0,index,0,JSON.stringify({alignment:center.includes(index)?'center':'left'}));
      const resize=[];
      const rowHeights=new Map();
      const metrics=sizes.length===cells?sizes.map(({width,row,span},cellIdx)=>{
        const cell=JSON.parse(doc.getCellProperties(0,i,0,cellIdx));
        if(span===1)rowHeights.set(row,Math.max(rowHeights.get(row)||1875,cell.height));
        return cell;
      }):[];
      metrics.forEach((cell,cellIdx)=>{
        const {width,row,span}=sizes[cellIdx];
        let height=0;
        for(let r=row;r<row+span;r++)height+=rowHeights.get(r)||1875;
        const widthDelta=width>0?width*75-cell.width:0;
        const heightDelta=Math.max(0,height-cell.height);
        if(widthDelta||heightDelta)resize.push({cellIdx,widthDelta,heightDelta});
      });
      if(resize.length)doc.resizeTableCells(0,i,0,JSON.stringify(resize));
      if(i>0&&heading){
        doc.applyParaFormat(0,i-1,'{"keepWithNext":true,"spacingBefore":5,"spacingAfter":4}');
        pairs.push(i);
      }
    }
  }finally{doc.endBatch();}
  // Inline tables stay together, but an oversized inline table clips its last rows.
  // Leave room for a heading and enable cell continuation on taller tables.
  const page=JSON.parse(doc.getPageDef(0));
  const available=page.height-page.marginTop-page.marginBottom-page.marginHeader-page.marginFooter-4200;
  for(const i of indices){
    if(JSON.parse(doc.getTableProperties(0,i,0)).tableHeight>available)
      doc.setTableProperties(0,i,0,'{"treatAsChar":false,"pageBreak":1}');
  }
  for(const i of pairs){
    const title=JSON.parse(doc.getCursorRect(0,i-1,0)),table=JSON.parse(doc.getTableBBox(0,i,0));
    const bottom=(page.height-page.marginBottom-page.marginFooter)*96/7200;
    if((title.pageIndex<table.pageIndex||title.y>bottom-100)&&title.y>90)doc.applyParaFormat(0,i-1,'{"pageBreakBefore":true}');
  }
}
self.onmessage=async ({data})=>{
  try{
    const file=await fetch('./rhwp/rhwp_bg.wasm');
    if(!file.ok)throw Error('HWP engine unavailable');
    await init({module_or_path:await file.arrayBuffer()});
    const doc=HwpDocument.createEmpty();
    try{
      doc.createBlankDocument();
      doc.setPageDef(0,JSON.stringify({width:59528,height:84189,marginLeft:5102,marginRight:5102,marginTop:4252,marginBottom:4252,marginHeader:0,marginFooter:0}));
      const result=JSON.parse(doc.pasteHtml(0,0,0,data.html));
      if(!result.ok)throw Error('HWP import failed');
      layout(doc,data.tables);
      const bytes=doc.exportHwp();
      if(!bytes.length)throw Error('HWP export failed');
      self.postMessage(bytes,[bytes.buffer]);
    }finally{doc.free();}
  }catch(error){self.postMessage({error:error.name});}
};