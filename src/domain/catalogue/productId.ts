// A catalogue product's id, `<shop>:<the shop's product id>`, as the address and the product
// endpoint accept it. In the domain so the browser can check `?product=` without pulling the
// server's code (Drizzle) into its bundle.

export const PRODUCT_ID = /^[a-z-]{2,40}:\S{1,150}$/
