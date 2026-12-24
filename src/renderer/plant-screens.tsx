import { PLANT_DELIVERY_LIST } from '../modules/energy-plants/domain/delivery-list';
import { PLANT_SCHEDULE_TEMPLATE } from '../modules/energy-plants/domain/schedule-template';
import { Levantamiento } from '../modules/energy-plants/ui/Levantamiento';
import { PlantResumen } from '../modules/energy-plants/ui/PlantResumen';
import type { PlantScreens } from '../modules/pmo/ui/plant-slots';

// Composición (constitución 10): aquí, y solo aquí, se juntan las pantallas de Plantas Nuevas con la ficha del núcleo.

export const plantScreens: PlantScreens = {
  scheduleTemplate: PLANT_SCHEDULE_TEMPLATE,
  transferSeed: (view) => {
    const plant = view.computed.plant;
    if (plant === null) return undefined;
    const modality = plant.modality?.startsWith('Parcial')
      ? 'Parcial'
      : plant.modality?.startsWith('Definitiva')
        ? 'Definitiva'
        : null;
    return {
      system: plant.plantName,
      goLive: plant.cod,
      techLead: view.general.projectManager,
      opsTechOwner: plant.opsRep,
      modality,
      sections: plant.sections,
      list: PLANT_DELIVERY_LIST,
    };
  },
  summary: (props) => <PlantResumen {...props} />,
  levantamiento: (props) => <Levantamiento {...props} />,
};
