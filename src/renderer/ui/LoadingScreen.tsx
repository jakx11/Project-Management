import logo from '../assets/pulse-logo-original.jpg';

/** Pantalla de carga de la app (CA-01): logo, barra animada en el naranja de acento y aviso para lectores de pantalla. */
export function LoadingScreen() {
  return (
    <main className="canvas loading-screen" aria-busy="true">
      <img className="loading-logo" src={logo} alt="PULSE CMI" />
      <div className="loading-bar" aria-hidden="true">
        <i />
      </div>
      <p className="sub" role="status">
        Abriendo la app…
      </p>
    </main>
  );
}
