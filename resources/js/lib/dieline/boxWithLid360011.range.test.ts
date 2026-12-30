import readings from './reference/range/360011.json';
import thin from './reference/range/360011-1mm.json';
import thinnest from './reference/range/360011-0.5mm.json';
import { checkRange } from './rangeCheck';

checkRange('Pacdora 360011', readings);
checkRange('Pacdora 360011 in 1 mm board', thin);
checkRange('Pacdora 360011 in 0.5 mm board', thinnest);
