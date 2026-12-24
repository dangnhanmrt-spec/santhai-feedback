import {snapshot} from './index.mjs';
Deno.serve(req=>snapshot(req,Deno.env));
