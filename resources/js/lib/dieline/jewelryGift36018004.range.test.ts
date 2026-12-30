import readings from './reference/range/36018004.json';
import thin from './reference/range/36018004-1mm.json';
import { checkRange } from './rangeCheck';

checkRange('Pacdora 36018004', readings);
checkRange('Pacdora 36018004 in 1 mm board', thin);
