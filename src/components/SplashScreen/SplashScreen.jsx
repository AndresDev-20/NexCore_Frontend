import './SplashScreen.css';

/** Pantalla mientras se comprueba la sesión al abrir NexCore. */
export function SplashScreen() {
  return (
    <div className="splash" role="status" aria-live="polite">
      <div className="splash__mark">
        <span className="splash__ring" aria-hidden="true" />
        <img
          className="splash__image"
          src="/brand/nexcore-mark-192.png"
          alt=""
          width="96"
          height="96"
        />
      </div>
      <p className="splash__text">Cargando NexCore…</p>
    </div>
  );
}
