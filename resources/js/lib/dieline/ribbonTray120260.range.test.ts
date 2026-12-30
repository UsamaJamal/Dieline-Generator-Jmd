import thin from './reference/range/120260-0.5mm.json';
import readings from './reference/range/120260.json';
import { checkRange } from './rangeCheck';

checkRange('Pacdora 120260', readings);
checkRange('Pacdora 120260, 350 g white', thin);
