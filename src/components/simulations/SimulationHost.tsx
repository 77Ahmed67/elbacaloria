import type { SimulationKind } from '../../types/lesson';
import { ParabolaSim } from './ParabolaSim';
import { OhmsLawSim } from './OhmsLawSim';
import { ProjectileSim } from './ProjectileSim';
import { PlantTransportSim } from './PlantTransportSim';
import { RatioSim } from './RatioSim';
import { BinarySearchSim } from './BinarySearchSim';

interface SimulationHostProps {
  kind: SimulationKind;
}

export function SimulationHost({ kind }: SimulationHostProps) {
  switch (kind) {
    case 'parabola':
      return <ParabolaSim />;
    case 'ohms-law':
      return <OhmsLawSim />;
    case 'projectile':
      return <ProjectileSim />;
    case 'plant-transport':
      return <PlantTransportSim />;
    case 'ratio':
      return <RatioSim />;
    case 'binary-search':
      return <BinarySearchSim />;
  }
}
