import { Levantamiento } from '../modules/energy-plants/ui/Levantamiento';
import { PlantResumen } from '../modules/energy-plants/ui/PlantResumen';
import type { PlantScreens } from '../modules/pmo/ui/plant-slots';

// Composición (constitución 10): aquí, y solo aquí, se juntan las pantallas de Plantas Nuevas con la ficha del núcleo.

export const plantScreens: PlantScreens = {
  summary: (props) => <PlantResumen {...props} />,
  levantamiento: (props) => <Levantamiento {...props} />,
};
