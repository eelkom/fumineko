import { FOUNDING_DAYS } from "./constants";
import { addDays, type LocalDate } from "./localDate";

/** 평생 창립가의 마지막 날. 출시일이 1일째이고 FOUNDING_DAYS째 날까지다 */
export const foundingUntil = (launch: LocalDate): LocalDate => addDays(launch, FOUNDING_DAYS - 1);

/** 오늘(기기 로컬 날짜) 평생 창립가가 열려 있는가. 출시일이 정해지기 전(null)에는 열지 않는다 */
export const isFoundingOpen = (today: LocalDate, launch: LocalDate | null): boolean => launch !== null && today >= launch && today <= foundingUntil(launch);
