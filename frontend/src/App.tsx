import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import Home from './pages/Home';
import CartPage from './pages/Cart';

function BackendStatus() {
  const [status, setStatus] = useState<string>('Testing connection...');

  useEffect(() => {
    // 自动读取我们在 .env 里配置的地址
    const apiUrl = import.meta.env.VITE_API_URL;
    if (!apiUrl) {
      setStatus('Error: VITE_API_URL is missing in .env');
      return;
    }

    // 发送一个最简单的 GraphQL 查询请求：{ hello }
    fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '{ hello }' })
    })
      .then(res => res.json())
      .then(data => {
        if (data.errors) {
          setStatus(`GraphQL Error: ${data.errors[0].message}`);
        } else {
          setStatus(`Backend connected ✅: ${data.data.hello}`);
        }
      })
      .catch(err => setStatus(`Connection failed ❌: ${err.message}`));
  }, []);

  return (
    <div className="bg-emerald-50 border-l-4 border-emerald-500 p-4 mb-6 rounded text-emerald-800 font-medium">
      {status}
    </div>
  );
}

function App() {
  return (
    <BrowserRouter>
      <nav className="border-b p-4 flex justify-between items-center bg-zinc-900 text-white">
        <h1 className="text-xl font-bold">Electric Merchant</h1>
        <div className="space-x-4">
          <Link to="/" className="hover:text-gray-300">Products</Link>
          <Link to="/cart" className="hover:text-gray-300">Cart</Link>
        </div>
      </nav>
      <main className="p-8">
        <BackendStatus />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/cart" element={<CartPage />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}

export default App;
