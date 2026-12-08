import { AllocationEngine } from '../../src/services/allocationEngine';
import { NavigationService, MapValidationError, FacilityNavigationMap } from '../../src/services/navigationService';

describe('Module 2: Intelligent Allocation & Navigation', () => {
  describe('AllocationEngine compatibility', () => {
    it('allows TRUCK only in HEAVY slots', () => {
      expect(AllocationEngine.isCompatible('TRUCK', 'HEAVY')).toBe(true);
      expect(AllocationEngine.isCompatible('TRUCK', 'NORMAL')).toBe(false);
      expect(AllocationEngine.isCompatible('TRUCK', 'EV')).toBe(false);
    });

    it('allows EV_BIKE in TWO_WHEELER, EV, and NORMAL slots', () => {
      expect(AllocationEngine.isCompatible('EV_BIKE', 'EV')).toBe(true);
      expect(AllocationEngine.isCompatible('EV_BIKE', 'TWO_WHEELER')).toBe(true);
      expect(AllocationEngine.isCompatible('EV_BIKE', 'NORMAL')).toBe(true);
      expect(AllocationEngine.isCompatible('EV_BIKE', 'HEAVY')).toBe(false);
    });

    it('prevents CAR and EV_CAR from TWO_WHEELER slots', () => {
      expect(AllocationEngine.isCompatible('CAR', 'TWO_WHEELER')).toBe(false);
      expect(AllocationEngine.isCompatible('EV_CAR', 'TWO_WHEELER')).toBe(false);
      expect(AllocationEngine.isCompatible('EV_CAR', 'EV')).toBe(true);
    });
  });

  describe('NavigationService map validation', () => {
    it('rejects self-loop edges', () => {
      const badMap: FacilityNavigationMap = {
        width: 1000,
        height: 600,
        nodes: [{ id: 'n1', label: 'Gate', type: 'GATE', x: 100, y: 100, floor: 1, gateId: 1 }],
        edges: [{ from: 'n1', to: 'n1', distance: 10 }],
        zones: [],
      };
      expect(() => NavigationService.validateMap(badMap)).toThrow(MapValidationError);
    });

    it('rejects edges referencing unknown nodes', () => {
      const badMap: FacilityNavigationMap = {
        width: 1000,
        height: 600,
        nodes: [{ id: 'n1', label: 'Gate', type: 'GATE', x: 100, y: 100, floor: 1, gateId: 1 }],
        edges: [{ from: 'n1', to: 'n99', distance: 10 }],
        zones: [],
      };
      expect(() => NavigationService.validateMap(badMap)).toThrow(MapValidationError);
    });

    it('computes shortest path and step-by-step directions', () => {
      const validMap: FacilityNavigationMap = {
        width: 1000,
        height: 600,
        nodes: [
          { id: 'g1', label: 'Main Gate', type: 'GATE', x: 50, y: 300, floor: 1, gateId: 1 },
          { id: 'j1', label: 'Central Junction', type: 'JUNCTION', x: 300, y: 300, floor: 1 },
          { id: 'r1', label: 'North Ramp', type: 'RAMP', x: 500, y: 300, floor: 2 },
          { id: 's1', label: 'Slot A-01', type: 'SLOT', x: 700, y: 200, floor: 2, slotId: 10 },
        ],
        edges: [
          { from: 'g1', to: 'j1', distance: 25 },
          { from: 'j1', to: 'r1', distance: 20, floorChange: true },
          { from: 'r1', to: 's1', distance: 15, directionHint: 'Turn left' },
        ],
        zones: [],
      };

      const route = NavigationService.computeRoute(validMap, 1, 10);
      expect(route.hasMapData).toBe(true);
      expect(route.totalDistanceMeters).toBe(60);
      expect(route.routeNodes.map((n) => n.id)).toEqual(['g1', 'j1', 'r1', 's1']);
      expect(route.directions.length).toBe(4);
      expect(route.directions.some((d) => d.isFloorChange)).toBe(true);
    });

    it('returns hasMapData: false when map is null', () => {
      const route = NavigationService.computeRoute(null, 1, 10);
      expect(route.hasMapData).toBe(false);
      expect(route.routeNodes).toEqual([]);
    });
  });
});
