// 模拟购物车数据
const cartItems = [
  { id: 'c1', name: 'MacBook Pro', price: 1999.99, quantity: 1 },
];

export default function CartPage() {
  const total = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);

  return (
    <div className="max-w-4xl mx-auto py-8">
      <h2 className="text-3xl font-bold tracking-tight mb-8">Shopping Cart</h2>
      
      {cartItems.length === 0 ? (
        <div className="text-center py-20 text-zinc-500 border border-dashed rounded-2xl">
          Your cart is empty
        </div>
      ) : (
        <div className="space-y-6">
          {cartItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between border-b pb-6 dark:border-zinc-800">
              <div className="flex items-center gap-6">
                <div className="w-24 h-24 bg-zinc-100 dark:bg-zinc-800 rounded-xl flex items-center justify-center text-xs text-zinc-400">
                  Img
                </div>
                <div>
                  <h3 className="text-lg font-semibold">{item.name}</h3>
                  <p className="text-zinc-500">${item.price}</p>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <div className="flex items-center border rounded-full px-3 py-1 dark:border-zinc-800">
                  <button className="px-2 text-zinc-500 hover:text-black dark:hover:text-white">-</button>
                  <span className="px-4 font-medium">{item.quantity}</span>
                  <button className="px-2 text-zinc-500 hover:text-black dark:hover:text-white">+</button>
                </div>
                <span className="font-bold w-24 text-right">${(item.price * item.quantity).toFixed(2)}</span>
              </div>
            </div>
          ))}
          
          <div className="flex justify-end pt-6">
            <div className="w-80">
              <div className="flex justify-between mb-4 text-lg font-bold">
                <span>Total</span>
                <span>${total.toFixed(2)}</span>
              </div>
              <button className="w-full bg-zinc-900 text-white rounded-full py-4 font-medium hover:bg-zinc-800 transition-colors dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200">
                Checkout
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
