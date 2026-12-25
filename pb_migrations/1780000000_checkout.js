migrate(app=>{
 const text=name=>({name,type:"text"});
 const number=name=>({name,type:"number",min:0});
 const products=new Collection({type:"base",name:"products",fields:[
 ...["sku","title","description","category"].map(text),number("price"),number("stock"),number("reserved"),{name:"enabled",type:"bool"}
 ],indexes:["CREATE UNIQUE INDEX idx_rcc_sku ON products (sku)"]});
 app.save(products);
 const test=new Record(products);
 const data={sku:"RCC-TEST-001",title:"Live Checkout Test Laptop (Dell Latitude Verification Unit)",price:1,stock:10,category:"Laptops",description:"End-to-end payment verification SKU ($1.00) for testing live PayPal, Visa, Mastercard, Amex, and Cash on Pickup flows.",enabled:true};
 for(const k in data)test.set(k,data[k]);
 app.save(test);
 app.save(new Collection({name:"orders",type:"base",fields:[
 ...["orderId","paymentStatus","orderStatus","paymentMethod","fulfillmentMethod","pickupCode","paypalOrderId","transactionId","payerEmail","paymentSource","owner","environment"].map(text),
 ...["subtotal","shippingCost","taxRate","taxAmount","total","capturedAmount","expires"].map(number),
 {name:"snapshot",type:"json"},{name:"created",type:"autodate",onCreate:true}
 ],indexes:["CREATE UNIQUE INDEX idx_rcc_order ON orders (orderId)","CREATE UNIQUE INDEX idx_rcc_code ON orders (pickupCode) WHERE pickupCode != ''","CREATE UNIQUE INDEX idx_rcc_tx ON orders (transactionId) WHERE transactionId != ''"]}));
})
