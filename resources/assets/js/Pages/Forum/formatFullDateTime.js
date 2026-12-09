import { DateTime } from 'luxon';

const formatFullDateTime = date => DateTime.fromISO(date).toLocaleString(DateTime.DATETIME_MED_WITH_WEEKDAY);

export default formatFullDateTime;
