import type {Exercise} from './data';
export type WorkoutPlan={id:string;title:string;scheduled_on:string;notes:string;status?:string;revision?:number;exercises:(Exercise & {restSec:number;notes?:string})[]};
