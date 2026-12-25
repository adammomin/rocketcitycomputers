// This private endpoint is called only by the Next.js server.
routerAdd("POST","/api/rcc/store",e=>{
 const key=$os.getenv("RCC_STORE_KEY");
 if(!key||e.request.header.get("X-Store-Key")!==key)return e.json(403,{});
 const input=JSON.parse(e.requestInfo().body.payload);
 let result;
 $app.runInTransaction(app=>{
 const product=sku=>app.findFirstRecordByData("products","sku",sku);
 const snapshot=r=>JSON.parse(r.getString("snapshot"));
 const stock=(lines,op)=>{
 for(const l of lines){
 const p=product(l.id),n=p.getInt("stock"),held=p.getInt("reserved");
 if(op==="reserve"||op==="cash"){
 if(!p.getBool("enabled")||n-held<l.qty||Math.round(p.getFloat("price")*100)!==l.price||p.getString("category")!==l.category)throw new BadRequestError("Inventory changed");
 }
 if(op==="reserve")p.set("reserved",held+l.qty);
 if(op==="release"||op==="paid")p.set("reserved",held-l.qty);
 if(op==="paid"||op==="cash")p.set("stock",n-l.qty);
 app.save(p);
 }
 };
 const now=Date.now();
 for(const old of app.findRecordsByFilter("orders","paymentStatus='created' && expires < {:now}","",100,0,{now})){
 stock(snapshot(old).lines,"release");old.set("paymentStatus","expired");app.save(old);
 }
 if(input.action==="catalog"){
 result=app.findRecordsByFilter("products","enabled=true","sku",0,0).map(p=>({id:p.getString("sku"),name:p.getString("title"),category:p.getString("category"),specs:p.getString("description"),price:Math.round(p.getFloat("price")*100),qty:p.getInt("stock")-p.getInt("reserved")}));
 return;
 }
 const creating=input.action==="create";
 const r=creating?new Record(app.findCollectionByNameOrId("orders")):app.findFirstRecordByData("orders","orderId",input.orderId);
 const set=obj=>{for(const k in obj)r.set(k,obj[k])};
 const status=r.getString("paymentStatus");
 if(creating){
 const cash=input.data.paymentMethod==="cash_pickup";
 if(cash&&input.data.fulfillmentMethod!=="local_pickup")throw new BadRequestError();
 stock(input.data.snapshot.lines,cash?"cash":"reserve");
 set(input.data);r.set("expires",now+1800000);
 }else{
 if(input.owner!==r.getString("owner")||input.environment!==r.getString("environment"))throw new ForbiddenError();
 if(input.action==="link"&&status==="created")r.set("paypalOrderId",input.paypalOrderId);
 if(input.action==="cancel"&&status==="created"){
 stock(snapshot(r).lines,"release");r.set("paymentStatus","cancelled");
 }
 if(input.action==="lock"||input.action==="paid"){
 if(!input.paypalOrderId||input.paypalOrderId!==r.getString("paypalOrderId")||!["created","capturing","paid"].includes(status))throw new BadRequestError();
 if(input.action==="lock"&&status==="created")r.set("paymentStatus","capturing");
 if(input.action==="paid"&&status==="capturing"){
 stock(snapshot(r).lines,"paid");set(input.data);r.set("paymentStatus","paid");r.set("orderStatus","processing");
 }
 }
 }
 if(input.action!=="read")app.save(r);
 result={snapshot:snapshot(r)};
 for(const k of ["orderId","paymentStatus","orderStatus","pickupCode","paypalOrderId","transactionId","paymentSource","paymentMethod","fulfillmentMethod"])result[k]=r.getString(k);
 });
 return e.json(200,result);
});
