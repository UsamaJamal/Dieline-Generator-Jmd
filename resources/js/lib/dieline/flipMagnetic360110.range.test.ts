import readings from './reference/range/360110.json';
import thin from './reference/range/360110-1mm.json';
import thinnest from './reference/range/360110-0.5mm.json';
import { checkRange } from './rangeCheck';

checkRange('Pacdora 360110', readings);
checkRange('Pacdora 360110 in 1 mm board', thin);
checkRange('Pacdora 360110 in 0.5 mm board', thinnest);
