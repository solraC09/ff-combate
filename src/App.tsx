// Roteamento simples sem biblioteca: "/" = entrada, "/m/FF-XXXX" = mesa.
// (A Vercel manda qualquer caminho para o index.html graças ao vercel.json.)
import { useEffect, useState } from "react";
import Home from "./components/Home";
import RoomPage from "./components/RoomPage";
import { supabaseConfigured } from "./lib/supabase";

function codeFromPath(): string | null {
  const m = location.pathname.match(/^\/m\/([A-Za-z0-9-]+)/);
  return m ? m[1].toUpperCase() : null;
}

export default function App() {
  const [code, setCode] = useState(codeFromPath);
  const [name, setName] = useState(() => localStorage.getItem("ffc-name") ?? "");

  useEffect(() => {
    const onPop = () => setCode(codeFromPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const saveName = (n: string) => { localStorage.setItem("ffc-name", n); setName(n); };

  if (!supabaseConfigured) {
    return (
      <div className="center-page">
        <div className="card narrow">
          <h1>Falta configurar o Supabase</h1>
          <p>Crie o arquivo <code>.env.local</code> (veja o <code>.env.example</code>) ou cadastre as variáveis
            <code> VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> na Vercel e publique de novo.</p>
        </div>
      </div>
    );
  }

  if (code && name) return <RoomPage code={code} myName={name} onRename={saveName} />;
  return <Home initialCode={code} name={name} onName={saveName} />;
}
