import level1 from '../questions/level-1.json'
import level2 from '../questions/level-2.json'
import level3 from '../questions/level-3.json'
import level4 from '../questions/level-4.json'
import level5 from '../questions/level-5.json'
import level6 from '../questions/level-6.json'
import level7 from '../questions/level-7.json'
import { parseBank } from './schema'

export const BANK = parseBank([level1, level2, level3, level4, level5, level6, level7])
