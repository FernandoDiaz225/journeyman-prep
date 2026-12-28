export type LevelNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface Level {
  number: LevelNumber
  title: string
  /** Share of the exam, in percent, from ICC's October 12, 2026 bulletin. */
  examShare: number
  /** concept id -> label */
  concepts: Record<string, string>
}

export const LEVELS: readonly Level[] = [
  {
    number: 1, title: 'General knowledge', examShare: 6,
    concepts: {
      'ohms-law': "Ohm's law",
      'power-energy': 'Power and energy',
      'series-parallel': 'Series and parallel circuits',
      'three-phase': 'Three-phase and power factor',
      'load-basics': 'Load calculation basics',
      'voltage-drop': 'Voltage drop',
      'definitions': 'Code definitions',
      'plan-reading': 'Plan reading',
      'code-navigation': 'Finding your way in the code book',
      'installation-basics': 'Working space and terminations',
    },
  },
  {
    number: 2, title: 'Services, grounding and bonding', examShare: 11,
    concepts: {
      'service-conductors': 'Service conductor sizing',
      'service-clearances': 'Overhead service clearances',
      'service-disconnect': 'Service disconnects',
      'service-load': 'Service load calculations',
      'fault-current': 'Fault current and equipment ratings',
      'electrode-system': 'Grounding electrode system',
      'electrode-conductor': 'Grounding electrode conductor',
      'service-bonding': 'Bonding and main bonding jumper',
      'transformers': 'Transformers and separately derived systems',
      'temporary-service': 'Temporary service and wiring',
    },
  },
  {
    number: 3, title: 'Feeders, branch circuits and conductors', examShare: 23,
    concepts: {
      'feeder-load': 'Feeder load calculations',
      'branch-load': 'Branch circuit load calculations',
      'branch-ratings': 'Branch circuit ratings',
      'required-outlets': 'Required outlets',
      'gfci': 'GFCI protection',
      'afci': 'AFCI protection',
      'ampacity': 'Conductor ampacity',
      'ampacity-adjustment': 'Ampacity correction and adjustment',
      'overcurrent': 'Overcurrent protection',
      'equipment-grounding': 'Equipment grounding conductors',
    },
  },
  {
    number: 4, title: 'Wiring methods and materials', examShare: 26,
    concepts: {
      'raceway-fill': 'Raceway fill',
      'metal-raceways': 'Metal raceways',
      'nonmetallic-raceways': 'Nonmetallic raceways',
      'cable-assemblies': 'Cable assemblies',
      'physical-protection': 'Protection from damage',
      'underground': 'Underground wiring',
      'box-fill': 'Box fill',
      'pull-boxes': 'Pull and junction boxes',
      'panelboards': 'Cabinets, panelboards and switchboards',
      'flexible-cords': 'Flexible cords and cables',
    },
  },
  {
    number: 5, title: 'Equipment, devices and controls', examShare: 17,
    concepts: {
      'luminaires': 'Luminaires',
      'recessed-closet': 'Recessed and closet lighting',
      'receptacles': 'Receptacles',
      'switches': 'Switches',
      'appliances': 'Appliances',
      'water-heaters': 'Water heaters',
      'space-heating': 'Electric space heating',
      'air-conditioning': 'Air conditioning and refrigeration',
      'disconnects': 'Equipment disconnects',
      'controllers': 'Control circuits and controllers',
    },
  },
  {
    number: 6, title: 'Motors and generators', examShare: 6,
    concepts: {
      'motor-current': 'Motor full-load current',
      'motor-conductors': 'Motor branch circuit conductors',
      'motor-overload': 'Motor overload protection',
      'motor-short-circuit': 'Motor short-circuit protection',
      'motor-feeders': 'Feeders for several motors',
      'motor-disconnects': 'Motor disconnects',
      'motor-controllers': 'Motor controllers',
      'nameplates': 'Motor nameplates and code letters',
      'generator-conductors': 'Generator conductors and protection',
      'generator-install': 'Generator installation',
    },
  },
  {
    number: 7, title: 'Special occupancies and conditions', examShare: 11,
    concepts: {
      'hazardous-locations': 'Hazardous location classes',
      'hazardous-wiring': 'Hazardous location wiring and seals',
      'health-care': 'Health care facilities',
      'garages': 'Commercial garages and fuel dispensing',
      'pools': 'Pools, spas and fountains',
      'mobile-rv': 'Mobile homes and RV parks',
      'signs-it': 'Signs and information technology equipment',
      'solar': 'Solar photovoltaic systems',
      'emergency': 'Emergency and standby systems',
      'fire-alarm': 'Fire alarm and signaling circuits',
    },
  },
]
