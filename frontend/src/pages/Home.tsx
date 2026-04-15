import { useEffect, useState } from 'react';

interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  inventory: {
    quantity: number;
    status: string;
  };
}

export default function Home() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    // 调用后端 GraphQL 地址
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:4000/graphql';
    
    // GraphQL Query: 请求产品和它的库存数量
    const query = `
      query GetProducts {
        products {
          id
          name
          price
          description
          inventory {
            quantity
            status
          }
        }
      }
    `;

    fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query })
    })
      .then(res => res.json())
      .then(result => {
        if (result.errors) {
          setError(result.errors[0].message);
        } else {
          setProducts(result.data.products);
        }
        setLoading(false);
      })
      .catch(err => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  if (loading) return <div className="p-8 text-center text-zinc-500 animate-pulse">Loading products from PostgreSQL...</div>;
  if (error) return <div className="p-8 text-center text-red-500">Error: {error}</div>;

  return (
    <div className="max-w-6xl mx-auto py-8">
      <div className="flex justify-between items-center mb-10">
        <h2 className="text-3xl font-bold tracking-tight text-emerald-900 border-l-4 border-emerald-500 pl-4">
          Real Database Products
        </h2>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-8">
        {products.map((product) => {
          // 根据从数据库查出的真实状态来判断
          const inStock = product.inventory.status === 'IN_STOCK' && product.inventory.quantity > 0;
          return (
            <div key={product.id} className="border border-zinc-200 rounded-2xl p-6 transition-all hover:shadow-lg bg-white group">
              <div className="aspect-square bg-zinc-50 rounded-xl mb-6 flex items-center justify-center text-zinc-300 border border-dashed border-zinc-200">
                [Image]
              </div>
              
              <h3 className="text-xl font-semibold mb-2 text-zinc-800">{product.name}</h3>
              <p className="text-zinc-500 text-sm mb-4 line-clamp-2">{product.description || 'No description'}</p>
              
              <div className="flex items-center justify-between mt-auto">
                <div>
                  <span className="text-xl font-bold text-emerald-600">${product.price}</span>
                  <div className="text-xs text-zinc-400 mt-1 font-medium">
                    📦 Stock: <span className="text-zinc-700">{product.inventory.quantity}</span> left
                  </div>
                </div>
                <button 
                  disabled={!inStock}
                  onClick={() => alert('点击后会发送 createOrder 的 Mutation 请求！(由于是演示代码暂不联调支付环节)')}
                  className={`px-5 py-2.5 rounded-full font-bold text-sm transition-colors ${
                    inStock 
                      ? 'bg-zinc-900 text-white hover:bg-zinc-700 focus:ring focus:ring-zinc-300' 
                      : 'bg-zinc-100 text-zinc-400 cursor-not-allowed'
                  }`}
                >
                  {inStock ? 'Buy Now' : 'Out of Stock'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
