import logo from '../assets/somoscmi.png';
import { PanelIcon, ThemeIcon } from './icons';
import { useShellTools } from './shell-context';

// Piezas de la cabecera de pantalla que comparten el PageHeader y la barra mínima del Shell.

/**
 * Botón de panel. Hay dos con el mismo `aria-controls`: el de arriba de la barra (`side`) y el de la cabecera
 * (`header`, visible solo con la barra escondida). La etiqueta cambia con el estado.
 */
export function SidebarToggle({ variant }: { variant: 'side' | 'header' }) {
  const tools = useShellTools();
  if (tools === null) return null;
  const label = tools.collapsed ? 'Mostrar barra lateral' : 'Esconder barra lateral';
  return (
    <button
      className={variant === 'side' ? 'ptoggle' : 'ptoggle hdr-toggle'}
      type="button"
      data-sidebar-toggle={variant}
      aria-controls={tools.sidebarId}
      aria-expanded={!tools.collapsed}
      aria-label={label}
      title={label}
      onClick={tools.toggleSidebar}
    >
      <PanelIcon />
    </button>
  );
}

export function ThemeButton() {
  const tools = useShellTools();
  if (tools === null) return null;
  return (
    <button
      className="theme"
      type="button"
      onClick={tools.toggleTheme}
      aria-label={tools.dark ? 'Cambiar a fondo claro' : 'Cambiar a fondo oscuro'}
    >
      <ThemeIcon dark={tools.dark} />
      {tools.dark ? 'Fondo claro' : 'Fondo oscuro'}
    </button>
  );
}

/** Logo SomosCMI sobre placa blanca (el PNG tiene fondo claro: en el tema oscuro necesita la placa). */
export function LogoPlate() {
  return (
    <div className="plate">
      <img src={logo} alt="SomosCMI" />
    </div>
  );
}
