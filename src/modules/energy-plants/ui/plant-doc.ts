import type { ProjectView } from '../../../renderer/api';
import type { PlantData } from '../domain/types';

/** El documento del Levantamiento de una planta (el núcleo lo lleva opaco). */
export const plantDocOf = (view: ProjectView): PlantData => view.plant as PlantData;
