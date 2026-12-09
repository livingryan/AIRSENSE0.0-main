export type Region = 'north' | 'south' | 'east' | 'west' | 'central' | 'northeast';

export type Corridor =
  | 'indo-gangetic'
  | 'punjab-stubble'
  | 'damodar-coal'
  | 'singrauli-coal'
  | 'mahanadi-coal'
  | 'vidarbha-thermal'
  | 'gujarat-petrochem'
  | 'mumbai-industrial'
  | 'deccan-urban'
  | 'coastal-south'
  | 'himalayan'
  | 'northeast-wetland';

export type SourceClass =
  | 'agriculture' | 'livestock' | 'landfill' | 'wastewater'
  | 'oil-gas' | 'coal-mining' | 'wetlands' | 'industrial' | 'transport';

export interface CityPoint {
  id: string;
  name: string;
  state: string;
  region: Region;
  corridor: Corridor;
  lat: number;
  lon: number;
  tier: 1 | 2 | 3;
  seedAqi: number;
  seedMethanePpb: number;
  dominantSource: SourceClass;
}

export type IndiaCity = CityPoint;

export const REGION_LABEL: Record<Region, string> = {
  north: 'Northern Plains',
  south: 'Peninsular South',
  east: 'Eastern Belt',
  west: 'Western Corridor',
  central: 'Central Highlands',
  northeast: 'North-East',
};

export const CORRIDOR_LABEL: Record<Corridor, string> = {
  'indo-gangetic': 'Indo-Gangetic Plain',
  'punjab-stubble': 'Punjab Stubble Belt',
  'damodar-coal': 'Damodar Coal Corridor',
  'singrauli-coal': 'Singrauli Energy Cluster',
  'mahanadi-coal': 'Mahanadi Coal Basin',
  'vidarbha-thermal': 'Vidarbha Thermal Belt',
  'gujarat-petrochem': 'Gujarat Petrochemical Arc',
  'mumbai-industrial': 'Mumbai Industrial Rim',
  'deccan-urban': 'Deccan Urban Grid',
  'coastal-south': 'Southern Coastal Arc',
  himalayan: 'Himalayan Foothills',
  'northeast-wetland': 'North-East Wetlands',
};

export const INDIA_CITIES: CityPoint[] = [
  // ── North: Indo-Gangetic & NCR ──────────────────────────────
  { id: 'delhi',       name: 'Delhi',        state: 'Delhi',          region: 'north', corridor: 'indo-gangetic', lat: 28.6139, lon: 77.2090, tier: 1, seedAqi: 312, seedMethanePpb: 2180, dominantSource: 'transport' },
  { id: 'gurugram',    name: 'Gurugram',     state: 'Haryana',        region: 'north', corridor: 'indo-gangetic', lat: 28.4595, lon: 77.0266, tier: 1, seedAqi: 286, seedMethanePpb: 2060, dominantSource: 'transport' },
  { id: 'noida',       name: 'Noida',        state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 28.5355, lon: 77.3910, tier: 1, seedAqi: 298, seedMethanePpb: 2110, dominantSource: 'landfill' },
  { id: 'ghaziabad',   name: 'Ghaziabad',    state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 28.6692, lon: 77.4538, tier: 2, seedAqi: 321, seedMethanePpb: 2145, dominantSource: 'industrial' },
  { id: 'faridabad',   name: 'Faridabad',    state: 'Haryana',        region: 'north', corridor: 'indo-gangetic', lat: 28.4089, lon: 77.3178, tier: 2, seedAqi: 304, seedMethanePpb: 2090, dominantSource: 'industrial' },
  { id: 'meerut',      name: 'Meerut',       state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 28.9845, lon: 77.7064, tier: 2, seedAqi: 268, seedMethanePpb: 2040, dominantSource: 'agriculture' },
  { id: 'agra',        name: 'Agra',         state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 27.1767, lon: 78.0081, tier: 2, seedAqi: 241, seedMethanePpb: 1985, dominantSource: 'industrial' },
  { id: 'kanpur',      name: 'Kanpur',       state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 26.4499, lon: 80.3319, tier: 1, seedAqi: 279, seedMethanePpb: 2075, dominantSource: 'wastewater' },
  { id: 'lucknow',     name: 'Lucknow',      state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 26.8467, lon: 80.9462, tier: 1, seedAqi: 262, seedMethanePpb: 2030, dominantSource: 'transport' },
  { id: 'prayagraj',   name: 'Prayagraj',    state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 25.4358, lon: 81.8463, tier: 2, seedAqi: 248, seedMethanePpb: 2015, dominantSource: 'wastewater' },
  { id: 'varanasi',    name: 'Varanasi',     state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 25.3176, lon: 82.9739, tier: 2, seedAqi: 255, seedMethanePpb: 2095, dominantSource: 'wastewater' },
  { id: 'gorakhpur',   name: 'Gorakhpur',    state: 'Uttar Pradesh',  region: 'north', corridor: 'indo-gangetic', lat: 26.7606, lon: 83.3732, tier: 3, seedAqi: 212, seedMethanePpb: 2055, dominantSource: 'agriculture' },
  { id: 'patna',       name: 'Patna',        state: 'Bihar',          region: 'east',  corridor: 'indo-gangetic', lat: 25.5941, lon: 85.1376, tier: 1, seedAqi: 274, seedMethanePpb: 2140, dominantSource: 'agriculture' },
  { id: 'gaya',        name: 'Gaya',         state: 'Bihar',          region: 'east',  corridor: 'indo-gangetic', lat: 24.7955, lon: 85.0002, tier: 3, seedAqi: 236, seedMethanePpb: 2060, dominantSource: 'agriculture' },
  { id: 'muzaffarpur', name: 'Muzaffarpur',  state: 'Bihar',          region: 'east',  corridor: 'indo-gangetic', lat: 26.1209, lon: 85.3647, tier: 3, seedAqi: 258, seedMethanePpb: 2120, dominantSource: 'livestock' },

  // ── North: Punjab stubble belt ──────────────────────────────
  { id: 'chandigarh',  name: 'Chandigarh',   state: 'Chandigarh',     region: 'north', corridor: 'punjab-stubble', lat: 30.7333, lon: 76.7794, tier: 2, seedAqi: 198, seedMethanePpb: 1945, dominantSource: 'transport' },
  { id: 'ludhiana',    name: 'Ludhiana',     state: 'Punjab',         region: 'north', corridor: 'punjab-stubble', lat: 30.9010, lon: 75.8573, tier: 2, seedAqi: 244, seedMethanePpb: 2085, dominantSource: 'agriculture' },
  { id: 'amritsar',    name: 'Amritsar',     state: 'Punjab',         region: 'north', corridor: 'punjab-stubble', lat: 31.6340, lon: 74.8723, tier: 2, seedAqi: 231, seedMethanePpb: 2070, dominantSource: 'agriculture' },
  { id: 'jalandhar',   name: 'Jalandhar',    state: 'Punjab',         region: 'north', corridor: 'punjab-stubble', lat: 31.3260, lon: 75.5762, tier: 3, seedAqi: 226, seedMethanePpb: 2050, dominantSource: 'agriculture' },
  { id: 'patiala',     name: 'Patiala',      state: 'Punjab',         region: 'north', corridor: 'punjab-stubble', lat: 30.3398, lon: 76.3869, tier: 3, seedAqi: 219, seedMethanePpb: 2065, dominantSource: 'agriculture' },
  { id: 'bathinda',    name: 'Bathinda',     state: 'Punjab',         region: 'north', corridor: 'punjab-stubble', lat: 30.2110, lon: 74.9455, tier: 3, seedAqi: 207, seedMethanePpb: 2095, dominantSource: 'agriculture' },
  { id: 'hisar',       name: 'Hisar',        state: 'Haryana',        region: 'north', corridor: 'punjab-stubble', lat: 29.1492, lon: 75.7217, tier: 3, seedAqi: 234, seedMethanePpb: 2080, dominantSource: 'livestock' },
  { id: 'karnal',      name: 'Karnal',       state: 'Haryana',        region: 'north', corridor: 'punjab-stubble', lat: 29.6857, lon: 76.9905, tier: 3, seedAqi: 228, seedMethanePpb: 2075, dominantSource: 'agriculture' },

  // ── North: Himalayan foothills ──────────────────────────────
  { id: 'dehradun',    name: 'Dehradun',     state: 'Uttarakhand',    region: 'north', corridor: 'himalayan', lat: 30.3165, lon: 78.0322, tier: 2, seedAqi: 142, seedMethanePpb: 1890, dominantSource: 'transport' },
  { id: 'haridwar',    name: 'Haridwar',     state: 'Uttarakhand',    region: 'north', corridor: 'himalayan', lat: 29.9457, lon: 78.1642, tier: 3, seedAqi: 168, seedMethanePpb: 1930, dominantSource: 'wastewater' },
  { id: 'shimla',      name: 'Shimla',       state: 'Himachal Pradesh', region: 'north', corridor: 'himalayan', lat: 31.1048, lon: 77.1734, tier: 3, seedAqi: 68,  seedMethanePpb: 1842, dominantSource: 'transport' },
  { id: 'srinagar',    name: 'Srinagar',     state: 'Jammu & Kashmir',region: 'north', corridor: 'himalayan', lat: 34.0837, lon: 74.7973, tier: 2, seedAqi: 126, seedMethanePpb: 1865, dominantSource: 'wetlands' },
  { id: 'jammu',       name: 'Jammu',        state: 'Jammu & Kashmir',region: 'north', corridor: 'himalayan', lat: 32.7266, lon: 74.8570, tier: 2, seedAqi: 154, seedMethanePpb: 1895, dominantSource: 'transport' },
  { id: 'leh',         name: 'Leh',          state: 'Ladakh',         region: 'north', corridor: 'himalayan', lat: 34.1526, lon: 77.5771, tier: 3, seedAqi: 41,  seedMethanePpb: 1808, dominantSource: 'livestock' },

  // ── North-West: Rajasthan ───────────────────────────────────
  { id: 'jaipur',      name: 'Jaipur',       state: 'Rajasthan',      region: 'north', corridor: 'indo-gangetic', lat: 26.9124, lon: 75.7873, tier: 1, seedAqi: 216, seedMethanePpb: 1960, dominantSource: 'transport' },
  { id: 'jodhpur',     name: 'Jodhpur',      state: 'Rajasthan',      region: 'west',  corridor: 'indo-gangetic', lat: 26.2389, lon: 73.0243, tier: 2, seedAqi: 178, seedMethanePpb: 1925, dominantSource: 'industrial' },
  { id: 'udaipur',     name: 'Udaipur',      state: 'Rajasthan',      region: 'west',  corridor: 'indo-gangetic', lat: 24.5854, lon: 73.7125, tier: 3, seedAqi: 148, seedMethanePpb: 1900, dominantSource: 'industrial' },
  { id: 'kota',        name: 'Kota',         state: 'Rajasthan',      region: 'west',  corridor: 'indo-gangetic', lat: 25.2138, lon: 75.8648, tier: 2, seedAqi: 186, seedMethanePpb: 1955, dominantSource: 'industrial' },
  { id: 'bikaner',     name: 'Bikaner',      state: 'Rajasthan',      region: 'west',  corridor: 'indo-gangetic', lat: 28.0229, lon: 73.3119, tier: 3, seedAqi: 162, seedMethanePpb: 1915, dominantSource: 'livestock' },
  { id: 'ajmer',       name: 'Ajmer',        state: 'Rajasthan',      region: 'west',  corridor: 'indo-gangetic', lat: 26.4499, lon: 74.6399, tier: 3, seedAqi: 171, seedMethanePpb: 1920, dominantSource: 'transport' },

  // ── East: Damodar coal corridor & Bengal ────────────────────
  { id: 'kolkata',     name: 'Kolkata',      state: 'West Bengal',    region: 'east',  corridor: 'damodar-coal', lat: 22.5726, lon: 88.3639, tier: 1, seedAqi: 232, seedMethanePpb: 2165, dominantSource: 'transport' },
  { id: 'howrah',      name: 'Howrah',       state: 'West Bengal',    region: 'east',  corridor: 'damodar-coal', lat: 22.5958, lon: 88.2636, tier: 2, seedAqi: 245, seedMethanePpb: 2180, dominantSource: 'industrial' },
  { id: 'asansol',     name: 'Asansol',      state: 'West Bengal',    region: 'east',  corridor: 'damodar-coal', lat: 23.6739, lon: 86.9524, tier: 3, seedAqi: 258, seedMethanePpb: 2340, dominantSource: 'coal-mining' },
  { id: 'durgapur',    name: 'Durgapur',     state: 'West Bengal',    region: 'east',  corridor: 'damodar-coal', lat: 23.5204, lon: 87.3119, tier: 3, seedAqi: 251, seedMethanePpb: 2295, dominantSource: 'industrial' },
  { id: 'siliguri',    name: 'Siliguri',     state: 'West Bengal',    region: 'east',  corridor: 'himalayan',    lat: 26.7271, lon: 88.3953, tier: 3, seedAqi: 164, seedMethanePpb: 1950, dominantSource: 'transport' },
  { id: 'dhanbad',     name: 'Dhanbad',      state: 'Jharkhand',      region: 'east',  corridor: 'damodar-coal', lat: 23.7957, lon: 86.4304, tier: 2, seedAqi: 276, seedMethanePpb: 2480, dominantSource: 'coal-mining' },
  { id: 'bokaro',      name: 'Bokaro',       state: 'Jharkhand',      region: 'east',  corridor: 'damodar-coal', lat: 23.6693, lon: 86.1511, tier: 3, seedAqi: 262, seedMethanePpb: 2410, dominantSource: 'coal-mining' },
  { id: 'jamshedpur',  name: 'Jamshedpur',   state: 'Jharkhand',      region: 'east',  corridor: 'damodar-coal', lat: 22.8046, lon: 86.2029, tier: 2, seedAqi: 238, seedMethanePpb: 2265, dominantSource: 'industrial' },
  { id: 'ranchi',      name: 'Ranchi',       state: 'Jharkhand',      region: 'east',  corridor: 'damodar-coal', lat: 23.3441, lon: 85.3096, tier: 2, seedAqi: 198, seedMethanePpb: 2110, dominantSource: 'coal-mining' },

  // ── East: Odisha / Mahanadi basin ───────────────────────────
  { id: 'bhubaneswar', name: 'Bhubaneswar',  state: 'Odisha',         region: 'east',  corridor: 'mahanadi-coal', lat: 20.2961, lon: 85.8245, tier: 2, seedAqi: 162, seedMethanePpb: 1985, dominantSource: 'transport' },
  { id: 'cuttack',     name: 'Cuttack',      state: 'Odisha',         region: 'east',  corridor: 'mahanadi-coal', lat: 20.4625, lon: 85.8830, tier: 3, seedAqi: 174, seedMethanePpb: 2005, dominantSource: 'wastewater' },
  { id: 'rourkela',    name: 'Rourkela',     state: 'Odisha',         region: 'east',  corridor: 'mahanadi-coal', lat: 22.2604, lon: 84.8536, tier: 3, seedAqi: 221, seedMethanePpb: 2290, dominantSource: 'industrial' },
  { id: 'angul',       name: 'Angul',        state: 'Odisha',         region: 'east',  corridor: 'mahanadi-coal', lat: 20.8400, lon: 85.1018, tier: 3, seedAqi: 243, seedMethanePpb: 2455, dominantSource: 'coal-mining' },
  { id: 'talcher',     name: 'Talcher',      state: 'Odisha',         region: 'east',  corridor: 'mahanadi-coal', lat: 20.9490, lon: 85.2330, tier: 3, seedAqi: 254, seedMethanePpb: 2520, dominantSource: 'coal-mining' },

  // ── North-East ──────────────────────────────────────────────
  { id: 'guwahati',    name: 'Guwahati',     state: 'Assam',          region: 'northeast', corridor: 'northeast-wetland', lat: 26.1445, lon: 91.7362, tier: 2, seedAqi: 182, seedMethanePpb: 2075, dominantSource: 'wetlands' },
  { id: 'dibrugarh',   name: 'Dibrugarh',    state: 'Assam',          region: 'northeast', corridor: 'northeast-wetland', lat: 27.4728, lon: 94.9120, tier: 3, seedAqi: 134, seedMethanePpb: 2190, dominantSource: 'oil-gas' },
  { id: 'shillong',    name: 'Shillong',     state: 'Meghalaya',      region: 'northeast', corridor: 'northeast-wetland', lat: 25.5788, lon: 91.8933, tier: 3, seedAqi: 72,  seedMethanePpb: 1880, dominantSource: 'coal-mining' },
  { id: 'imphal',      name: 'Imphal',       state: 'Manipur',        region: 'northeast', corridor: 'northeast-wetland', lat: 24.8170, lon: 93.9368, tier: 3, seedAqi: 88,  seedMethanePpb: 1925, dominantSource: 'wetlands' },
  { id: 'agartala',    name: 'Agartala',     state: 'Tripura',        region: 'northeast', corridor: 'northeast-wetland', lat: 23.8315, lon: 91.2868, tier: 3, seedAqi: 118, seedMethanePpb: 2060, dominantSource: 'oil-gas' },
  { id: 'itanagar',    name: 'Itanagar',     state: 'Arunachal Pradesh', region: 'northeast', corridor: 'northeast-wetland', lat: 27.0844, lon: 93.6053, tier: 3, seedAqi: 64, seedMethanePpb: 1870, dominantSource: 'wetlands' },

  // ── Central: Madhya Pradesh & Chhattisgarh ──────────────────
  { id: 'bhopal',      name: 'Bhopal',       state: 'Madhya Pradesh', region: 'central', corridor: 'singrauli-coal', lat: 23.2599, lon: 77.4126, tier: 2, seedAqi: 174, seedMethanePpb: 1950, dominantSource: 'transport' },
  { id: 'indore',      name: 'Indore',       state: 'Madhya Pradesh', region: 'central', corridor: 'singrauli-coal', lat: 22.7196, lon: 75.8577, tier: 1, seedAqi: 168, seedMethanePpb: 1935, dominantSource: 'landfill' },
  { id: 'jabalpur',    name: 'Jabalpur',     state: 'Madhya Pradesh', region: 'central', corridor: 'singrauli-coal', lat: 23.1815, lon: 79.9864, tier: 2, seedAqi: 159, seedMethanePpb: 1945, dominantSource: 'industrial' },
  { id: 'gwalior',     name: 'Gwalior',      state: 'Madhya Pradesh', region: 'central', corridor: 'indo-gangetic',  lat: 26.2183, lon: 78.1828, tier: 2, seedAqi: 228, seedMethanePpb: 1975, dominantSource: 'transport' },
  { id: 'ujjain',      name: 'Ujjain',       state: 'Madhya Pradesh', region: 'central', corridor: 'singrauli-coal', lat: 23.1765, lon: 75.7885, tier: 3, seedAqi: 151, seedMethanePpb: 1910, dominantSource: 'agriculture' },
  { id: 'singrauli',   name: 'Singrauli',    state: 'Madhya Pradesh', region: 'central', corridor: 'singrauli-coal', lat: 24.1994, lon: 82.6755, tier: 3, seedAqi: 267, seedMethanePpb: 2560, dominantSource: 'coal-mining' },
  { id: 'raipur',      name: 'Raipur',       state: 'Chhattisgarh',   region: 'central', corridor: 'mahanadi-coal',  lat: 21.2514, lon: 81.6296, tier: 2, seedAqi: 213, seedMethanePpb: 2225, dominantSource: 'industrial' },
  { id: 'bhilai',      name: 'Bhilai',       state: 'Chhattisgarh',   region: 'central', corridor: 'mahanadi-coal',  lat: 21.2090, lon: 81.4285, tier: 3, seedAqi: 226, seedMethanePpb: 2310, dominantSource: 'industrial' },
  { id: 'korba',       name: 'Korba',        state: 'Chhattisgarh',   region: 'central', corridor: 'mahanadi-coal',  lat: 22.3595, lon: 82.7501, tier: 3, seedAqi: 248, seedMethanePpb: 2495, dominantSource: 'coal-mining' },
  { id: 'bilaspur-cg', name: 'Bilaspur',     state: 'Chhattisgarh',   region: 'central', corridor: 'mahanadi-coal',  lat: 22.0797, lon: 82.1409, tier: 3, seedAqi: 205, seedMethanePpb: 2240, dominantSource: 'coal-mining' },

  // ── West: Gujarat petrochemical arc ─────────────────────────
  { id: 'ahmedabad',   name: 'Ahmedabad',    state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 23.0225, lon: 72.5714, tier: 1, seedAqi: 196, seedMethanePpb: 2130, dominantSource: 'industrial' },
  { id: 'surat',       name: 'Surat',        state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 21.1702, lon: 72.8311, tier: 1, seedAqi: 184, seedMethanePpb: 2175, dominantSource: 'industrial' },
  { id: 'vadodara',    name: 'Vadodara',     state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 22.3072, lon: 73.1812, tier: 2, seedAqi: 177, seedMethanePpb: 2210, dominantSource: 'oil-gas' },
  { id: 'rajkot',      name: 'Rajkot',       state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 22.3039, lon: 70.8022, tier: 2, seedAqi: 165, seedMethanePpb: 2050, dominantSource: 'industrial' },
  { id: 'jamnagar',    name: 'Jamnagar',     state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 22.4707, lon: 70.0577, tier: 3, seedAqi: 158, seedMethanePpb: 2385, dominantSource: 'oil-gas' },
  { id: 'bharuch',     name: 'Bharuch',      state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 21.7051, lon: 72.9959, tier: 3, seedAqi: 189, seedMethanePpb: 2420, dominantSource: 'oil-gas' },
  { id: 'gandhinagar', name: 'Gandhinagar',  state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 23.2156, lon: 72.6369, tier: 3, seedAqi: 171, seedMethanePpb: 2095, dominantSource: 'transport' },
  { id: 'bhavnagar',   name: 'Bhavnagar',    state: 'Gujarat',        region: 'west', corridor: 'gujarat-petrochem', lat: 21.7645, lon: 72.1519, tier: 3, seedAqi: 152, seedMethanePpb: 2070, dominantSource: 'industrial' },

  // ── West: Mumbai industrial rim & Maharashtra ───────────────
  { id: 'mumbai',      name: 'Mumbai',       state: 'Maharashtra',    region: 'west', corridor: 'mumbai-industrial', lat: 19.0760, lon: 72.8777, tier: 1, seedAqi: 178, seedMethanePpb: 2195, dominantSource: 'landfill' },
  { id: 'navi-mumbai', name: 'Navi Mumbai',  state: 'Maharashtra',    region: 'west', corridor: 'mumbai-industrial', lat: 19.0330, lon: 73.0297, tier: 2, seedAqi: 169, seedMethanePpb: 2150, dominantSource: 'industrial' },
  { id: 'thane',       name: 'Thane',        state: 'Maharashtra',    region: 'west', corridor: 'mumbai-industrial', lat: 19.2183, lon: 72.9781, tier: 2, seedAqi: 186, seedMethanePpb: 2205, dominantSource: 'landfill' },
  { id: 'kalyan',      name: 'Kalyan-Dombivli', state: 'Maharashtra', region: 'west', corridor: 'mumbai-industrial', lat: 19.2403, lon: 73.1305, tier: 3, seedAqi: 192, seedMethanePpb: 2230, dominantSource: 'industrial' },
  { id: 'pune',        name: 'Pune',         state: 'Maharashtra',    region: 'west', corridor: 'deccan-urban',      lat: 18.5204, lon: 73.8567, tier: 1, seedAqi: 154, seedMethanePpb: 1965, dominantSource: 'transport' },
  { id: 'nashik',      name: 'Nashik',       state: 'Maharashtra',    region: 'west', corridor: 'deccan-urban',      lat: 19.9975, lon: 73.7898, tier: 2, seedAqi: 142, seedMethanePpb: 1930, dominantSource: 'agriculture' },
  { id: 'aurangabad',  name: 'Chh. Sambhajinagar', state: 'Maharashtra', region: 'west', corridor: 'deccan-urban',  lat: 19.8762, lon: 75.3433, tier: 3, seedAqi: 148, seedMethanePpb: 1940, dominantSource: 'industrial' },
  { id: 'nagpur',      name: 'Nagpur',       state: 'Maharashtra',    region: 'central', corridor: 'vidarbha-thermal', lat: 21.1458, lon: 79.0882, tier: 1, seedAqi: 181, seedMethanePpb: 2085, dominantSource: 'industrial' },
  { id: 'chandrapur',  name: 'Chandrapur',   state: 'Maharashtra',    region: 'central', corridor: 'vidarbha-thermal', lat: 19.9615, lon: 79.2961, tier: 3, seedAqi: 239, seedMethanePpb: 2450, dominantSource: 'coal-mining' },
  { id: 'amravati',    name: 'Amravati',     state: 'Maharashtra',    region: 'central', corridor: 'vidarbha-thermal', lat: 20.9374, lon: 77.7796, tier: 3, seedAqi: 166, seedMethanePpb: 2035, dominantSource: 'agriculture' },
  { id: 'solapur',     name: 'Solapur',      state: 'Maharashtra',    region: 'west',    corridor: 'deccan-urban',     lat: 17.6599, lon: 75.9064, tier: 3, seedAqi: 137, seedMethanePpb: 1915, dominantSource: 'agriculture' },
  { id: 'kolhapur',    name: 'Kolhapur',     state: 'Maharashtra',    region: 'west',    corridor: 'deccan-urban',     lat: 16.7050, lon: 74.2433, tier: 3, seedAqi: 124, seedMethanePpb: 1905, dominantSource: 'livestock' },
  { id: 'panaji',      name: 'Panaji',       state: 'Goa',            region: 'west',    corridor: 'coastal-south',    lat: 15.4909, lon: 73.8278, tier: 3, seedAqi: 86,  seedMethanePpb: 1865, dominantSource: 'transport' },

  // ── South: Deccan urban grid ────────────────────────────────
  { id: 'hyderabad',   name: 'Hyderabad',    state: 'Telangana',      region: 'south', corridor: 'deccan-urban', lat: 17.3850, lon: 78.4867, tier: 1, seedAqi: 148, seedMethanePpb: 1975, dominantSource: 'landfill' },
  { id: 'warangal',    name: 'Warangal',     state: 'Telangana',      region: 'south', corridor: 'deccan-urban', lat: 17.9689, lon: 79.5941, tier: 3, seedAqi: 129, seedMethanePpb: 1930, dominantSource: 'agriculture' },
  { id: 'bengaluru',   name: 'Bengaluru',    state: 'Karnataka',      region: 'south', corridor: 'deccan-urban', lat: 12.9716, lon: 77.5946, tier: 1, seedAqi: 118, seedMethanePpb: 1925, dominantSource: 'landfill' },
  { id: 'mysuru',      name: 'Mysuru',       state: 'Karnataka',      region: 'south', corridor: 'deccan-urban', lat: 12.2958, lon: 76.6394, tier: 3, seedAqi: 94,  seedMethanePpb: 1880, dominantSource: 'agriculture' },
  { id: 'hubballi',    name: 'Hubballi-Dharwad', state: 'Karnataka',  region: 'south', corridor: 'deccan-urban', lat: 15.3647, lon: 75.1240, tier: 3, seedAqi: 112, seedMethanePpb: 1895, dominantSource: 'transport' },
  { id: 'belagavi',    name: 'Belagavi',     state: 'Karnataka',      region: 'south', corridor: 'deccan-urban', lat: 15.8497, lon: 74.4977, tier: 3, seedAqi: 108, seedMethanePpb: 1890, dominantSource: 'agriculture' },
  { id: 'mangaluru',   name: 'Mangaluru',    state: 'Karnataka',      region: 'south', corridor: 'coastal-south', lat: 12.9141, lon: 74.8560, tier: 3, seedAqi: 82, seedMethanePpb: 1915, dominantSource: 'oil-gas' },
  { id: 'vijayawada',  name: 'Vijayawada',   state: 'Andhra Pradesh', region: 'south', corridor: 'coastal-south', lat: 16.5062, lon: 80.6480, tier: 2, seedAqi: 134, seedMethanePpb: 1955, dominantSource: 'agriculture' },
  { id: 'visakhapatnam', name: 'Visakhapatnam', state: 'Andhra Pradesh', region: 'south', corridor: 'coastal-south', lat: 17.6868, lon: 83.2185, tier: 2, seedAqi: 141, seedMethanePpb: 2095, dominantSource: 'industrial' },
  { id: 'guntur',      name: 'Guntur',       state: 'Andhra Pradesh', region: 'south', corridor: 'coastal-south', lat: 16.3067, lon: 80.4365, tier: 3, seedAqi: 126, seedMethanePpb: 1960, dominantSource: 'agriculture' },
  { id: 'tirupati',    name: 'Tirupati',     state: 'Andhra Pradesh', region: 'south', corridor: 'coastal-south', lat: 13.6288, lon: 79.4192, tier: 3, seedAqi: 104, seedMethanePpb: 1900, dominantSource: 'transport' },

  // ── South: Tamil Nadu & Kerala coastal arc ──────────────────
  { id: 'chennai',     name: 'Chennai',      state: 'Tamil Nadu',     region: 'south', corridor: 'coastal-south', lat: 13.0827, lon: 80.2707, tier: 1, seedAqi: 126, seedMethanePpb: 1985, dominantSource: 'landfill' },
  { id: 'coimbatore',  name: 'Coimbatore',   state: 'Tamil Nadu',     region: 'south', corridor: 'coastal-south', lat: 11.0168, lon: 76.9558, tier: 2, seedAqi: 98,  seedMethanePpb: 1890, dominantSource: 'industrial' },
  { id: 'madurai',     name: 'Madurai',      state: 'Tamil Nadu',     region: 'south', corridor: 'coastal-south', lat: 9.9252,  lon: 78.1198, tier: 2, seedAqi: 106, seedMethanePpb: 1905, dominantSource: 'agriculture' },
  { id: 'tiruchirappalli', name: 'Tiruchirappalli', state: 'Tamil Nadu', region: 'south', corridor: 'coastal-south', lat: 10.7905, lon: 78.7047, tier: 3, seedAqi: 111, seedMethanePpb: 1920, dominantSource: 'industrial' },
  { id: 'salem',       name: 'Salem',        state: 'Tamil Nadu',     region: 'south', corridor: 'coastal-south', lat: 11.6643, lon: 78.1460, tier: 3, seedAqi: 115, seedMethanePpb: 1915, dominantSource: 'industrial' },
  { id: 'tuticorin',   name: 'Thoothukudi',  state: 'Tamil Nadu',     region: 'south', corridor: 'coastal-south', lat: 8.7642,  lon: 78.1348, tier: 3, seedAqi: 119, seedMethanePpb: 2040, dominantSource: 'industrial' },
  { id: 'kochi',       name: 'Kochi',        state: 'Kerala',         region: 'south', corridor: 'coastal-south', lat: 9.9312,  lon: 76.2673, tier: 2, seedAqi: 79,  seedMethanePpb: 1950, dominantSource: 'wetlands' },
  { id: 'thiruvananthapuram', name: 'Thiruvananthapuram', state: 'Kerala', region: 'south', corridor: 'coastal-south', lat: 8.5241, lon: 76.9366, tier: 2, seedAqi: 71, seedMethanePpb: 1905, dominantSource: 'wetlands' },
  { id: 'kozhikode',   name: 'Kozhikode',    state: 'Kerala',         region: 'south', corridor: 'coastal-south', lat: 11.2588, lon: 75.7804, tier: 3, seedAqi: 74,  seedMethanePpb: 1920, dominantSource: 'wetlands' },
  { id: 'thrissur',    name: 'Thrissur',     state: 'Kerala',         region: 'south', corridor: 'coastal-south', lat: 10.5276, lon: 76.2144, tier: 3, seedAqi: 77,  seedMethanePpb: 1935, dominantSource: 'agriculture' },
  { id: 'kanyakumari', name: 'Kanyakumari',  state: 'Tamil Nadu',     region: 'south', corridor: 'coastal-south', lat: 8.0883,  lon: 77.5385, tier: 3, seedAqi: 62,  seedMethanePpb: 1870, dominantSource: 'wetlands' },
];

/* ── Derived helpers ─────────────────────────────────────────── */

export const CITY_COUNT = INDIA_CITIES.length;

export const CITIES_BY_ID: Record<string, CityPoint> = Object.fromEntries(
  INDIA_CITIES.map((c) => [c.id, c])
);

export function citiesByRegion(region: Region): CityPoint[] {
  return INDIA_CITIES.filter((c) => c.region === region);
}

export function citiesByCorridor(corridor: Corridor): CityPoint[] {
  return INDIA_CITIES.filter((c) => c.corridor === corridor);
}

export const REGION_ORDER: Region[] = ['north', 'west', 'central', 'east', 'south', 'northeast'];

export const CORRIDOR_ORDER: Corridor[] = [
  'indo-gangetic', 'punjab-stubble', 'damodar-coal', 'singrauli-coal',
  'mahanadi-coal', 'vidarbha-thermal', 'gujarat-petrochem', 'mumbai-industrial',
  'deccan-urban', 'coastal-south', 'himalayan', 'northeast-wetland',
];

/** CPCB AQI bands. Returns a label plus the badge class from aesthetic.css. */
export function aqiBand(aqi: number): { label: string; badge: string; tone: string } {
  if (aqi <= 50)  return { label: 'Good',      badge: 'badge-green',  tone: 'var(--color-good, #2E7D32)' };
  if (aqi <= 100) return { label: 'Satisfactory', badge: 'badge-green', tone: 'var(--color-good, #2E7D32)' };
  if (aqi <= 200) return { label: 'Moderate',  badge: 'badge-yellow', tone: 'var(--color-moderate, #F9A825)' };
  if (aqi <= 300) return { label: 'Poor',      badge: 'badge-orange', tone: 'var(--color-warning, #EF6C00)' };
  if (aqi <= 400) return { label: 'Very Poor', badge: 'badge-red',    tone: 'var(--color-critical, #C62828)' };
  return            { label: 'Severe',    badge: 'badge-red',    tone: 'var(--color-severe, #8E1B1B)' };
}

/** Simple fuzzy match used by the command palette. */
export function searchCities(query: string, limit = 8): CityPoint[] {
  const q = query.trim().toLowerCase();
  if (!q) return INDIA_CITIES.filter((c) => c.tier === 1).slice(0, limit);

  const scored = INDIA_CITIES.map((c) => {
    const name = c.name.toLowerCase();
    const state = c.state.toLowerCase();
    let score = 0;
    if (name === q) score = 100;
    else if (name.startsWith(q)) score = 80;
    else if (name.includes(q)) score = 60;
    else if (state.startsWith(q)) score = 40;
    else if (state.includes(q)) score = 30;
    else if (CORRIDOR_LABEL[c.corridor].toLowerCase().includes(q)) score = 20;
    if (score > 0) score += (4 - c.tier) * 2;
    return { city: c, score };
  })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map((s) => s.city);
}

/** National rollup for the landing snapshot. Replace with live service data when available. */
export function nationalSnapshot() {
  const aqis = INDIA_CITIES.map((c) => c.seedAqi);
  const ch4 = INDIA_CITIES.map((c) => c.seedMethanePpb);
  const mean = (a: number[]) => a.reduce((s, v) => s + v, 0) / a.length;
  const worst = [...INDIA_CITIES].sort((a, b) => b.seedAqi - a.seedAqi)[0];
  const cleanest = [...INDIA_CITIES].sort((a, b) => a.seedAqi - b.seedAqi)[0];

  return {
    cities: INDIA_CITIES.length,
    states: new Set(INDIA_CITIES.map((c) => c.state)).size,
    corridors: new Set(INDIA_CITIES.map((c) => c.corridor)).size,
    meanAqi: Math.round(mean(aqis)),
    peakCh4Ppm: +(Math.max(...ch4) / 1000).toFixed(2),
    severeCount: INDIA_CITIES.filter((c) => c.seedAqi > 300).length,
    worst,
    cleanest,
  };
}
