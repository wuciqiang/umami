import {
  Button,
  Dialog,
  Icon,
  ListItem,
  ListSeparator,
  Modal,
  Row,
  Select,
  Text,
} from '@umami/react-zen';
import { endOfDay, isAfter, startOfDay, subDays } from 'date-fns';
import { type Key, useMemo, useState } from 'react';
import { ControlledDialog } from '@/components/common/ControlledDialog';
import { DateDisplay } from '@/components/common/DateDisplay';
import {
  useDateRange,
  useDateRangeQuery,
  useMessages,
  useNavigation,
  useTimezone,
} from '@/components/hooks';
import { ArrowLeftRight, ChevronRight } from '@/components/icons';
import { DatePickerForm } from '@/components/metrics/DatePickerForm';
import { getDateRangeValue, getMaxSelectableDate } from '@/lib/date';
import { DateFilter } from './DateFilter';

export interface WebsiteDateFilterProps {
  websiteId?: string;
  compare?: string;
  showAllTime?: boolean;
  showButtons?: boolean;
  allowCompare?: boolean;
  allowCompareToggle?: boolean;
}

export function WebsiteDateFilter({
  websiteId,
  showAllTime = true,
  showButtons = true,
  allowCompare,
  allowCompareToggle,
}: WebsiteDateFilterProps) {
  const { timezone, fromUtc } = useTimezone();
  const { dateRange, dateCompare, hasCompare, isAllTime, isCustomRange } = useDateRange({
    timezone,
  });
  const { t, labels } = useMessages();
  const {
    router,
    updateParams,
    query: { compare = 'prev', offset = 0 },
  } = useNavigation();
  const [showComparePicker, setShowComparePicker] = useState(false);
  const zonedNow = fromUtc(new Date());
  const disableForward = isAllTime || isAfter(dateRange.endDate, zonedNow);
  const showCompare = (allowCompare || (allowCompareToggle && hasCompare)) && !isAllTime;
  const isCustomCompare = typeof compare === 'string' && compare.startsWith('range:');

  const websiteDateRange = useDateRangeQuery(websiteId);
  const { startDate, endDate } = websiteDateRange;
  const hasData = startDate && endDate;

  const handleChange = (date: string) => {
    if (date === 'all' && hasData) {
      router.push(
        updateParams({
          date: `${getDateRangeValue(websiteDateRange.startDate, websiteDateRange.endDate)}:all`,
          offset: undefined,
          page: 1,
        }),
      );
    } else {
      router.push(updateParams({ date, offset: undefined, unit: undefined, page: 1 }));
    }
  };

  const handleIncrement = increment => {
    router.push(updateParams({ offset: Number(offset) + increment }));
  };

  const handleToggleCompare = () => {
    router.push(updateParams({ compare: hasCompare ? undefined : 'prev' }));
  };

  const handleSelect = (nextCompare: Key) => {
    const value = String(nextCompare);
    if (value === 'custom') {
      setShowComparePicker(true);
      return;
    }
    if (value === 'yesterday') {
      const yesterday = subDays(zonedNow, 1);
      router.push(
        updateParams({
          compare: getDateRangeValue(startOfDay(yesterday), endOfDay(yesterday)),
        }),
      );
      return;
    }
    router.push(updateParams({ compare: value }));
  };

  const handleComparePickerChange = (value: string) => {
    setShowComparePicker(false);
    router.push(updateParams({ compare: value }));
  };

  const dateValue = useMemo(() => {
    return offset !== 0
      ? getDateRangeValue(dateRange.startDate, dateRange.endDate)
      : dateRange.value;
  }, [dateRange, offset]);

  const comparePickerStart = dateCompare?.startDate || startOfDay(subDays(zonedNow, 1));
  const comparePickerEnd =
    dateCompare?.endDate && dateCompare.endDate >= comparePickerStart
      ? dateCompare.endDate
      : endOfDay(subDays(zonedNow, 1));

  return (
    <Row wrap="wrap" gap alignItems="center">
      {showButtons && !isAllTime && !isCustomRange && (
        <Row gap="1">
          <Button onPress={() => handleIncrement(-1)} variant="outline">
            <Icon rotate={180}>
              <ChevronRight />
            </Icon>
          </Button>
          <Button onPress={() => handleIncrement(1)} variant="outline" isDisabled={disableForward}>
            <Icon>
              <ChevronRight />
            </Icon>
          </Button>
        </Row>
      )}
      <DateFilter
        className="min-w-[200px]"
        value={dateValue}
        onChange={handleChange}
        showAllTime={hasData && showAllTime}
        renderDate={+offset !== 0}
      />
      {allowCompareToggle && !allowCompare && !isAllTime && (
        <Button
          onPress={handleToggleCompare}
          variant={hasCompare ? 'primary' : 'outline'}
          aria-pressed={hasCompare}
        >
          <Icon size="sm">
            <ArrowLeftRight />
          </Icon>
          <Text>{t(labels.compare)}</Text>
        </Button>
      )}
      {showCompare && (
        <Row alignItems="center" gap>
          <Text weight="bold">VS</Text>
          <Row className="min-w-[200px]">
            <Select
              value={compare}
              onChange={handleSelect}
              renderValue={({ defaultChildren }) =>
                isCustomCompare && dateCompare?.startDate && dateCompare?.endDate ? (
                  <DateDisplay startDate={dateCompare.startDate} endDate={dateCompare.endDate} />
                ) : (
                  defaultChildren
                )
              }
              buttonProps={{ style: { minWidth: 200 } }}
              popoverProps={{ style: { minWidth: 200 } }}
            >
              <ListItem id="prev">{t(labels.previousPeriod)}</ListItem>
              <ListItem id="yoy">{t(labels.previousYear)}</ListItem>
              <ListItem id="yesterday">{t(labels.yesterday)}</ListItem>
              <ListSeparator />
              <ListItem id="custom">{t(labels.customRange)}</ListItem>
            </Select>
          </Row>
        </Row>
      )}
      {showComparePicker && (
        <ControlledDialog>
          <Modal isOpen={true}>
            <Dialog>
              <DatePickerForm
                startDate={comparePickerStart}
                endDate={comparePickerEnd}
                minDate={new Date(2000, 0, 1)}
                maxDate={getMaxSelectableDate()}
                onChange={handleComparePickerChange}
                onClose={() => setShowComparePicker(false)}
              />
            </Dialog>
          </Modal>
        </ControlledDialog>
      )}
    </Row>
  );
}
