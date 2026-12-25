import { Column, FloatingTooltip, Row, StatusLight, Text } from '@umami/react-zen';
import type { ReactNode } from 'react';

export interface ChartTooltipItem {
  color?: string;
  label?: string;
  value: ReactNode;
}

export function ChartTooltip({
  title,
  color,
  value,
  items,
}: {
  title?: string;
  color?: string;
  value?: ReactNode;
  items?: ChartTooltipItem[];
}) {
  return (
    <FloatingTooltip style={{ backgroundColor: 'transparent', padding: 0 }}>
      <Column
        gap="2"
        padding="3"
        borderRadius="md"
        style={{
          backgroundColor: 'rgba(17, 24, 39, 0.92)',
          borderRadius: '8px',
          color: 'white',
          gap: '8px',
          padding: '10px 14px',
          minWidth: '150px',
          boxShadow: '0 8px 20px rgba(0, 0, 0, 0.18)',
        }}
      >
        {title && (
          <Text
            size="sm"
            style={{
              fontSize: '12px',
              lineHeight: '16px',
              color: 'rgba(255, 255, 255, 0.72)',
              fontWeight: 500,
            }}
          >
            {title}
          </Text>
        )}
        {items && items.length > 0 ? (
          <Column gap="1" style={{ gap: '6px' }}>
            {items.map((item, idx) => (
              <Row
                key={`${item.label ?? idx}-${idx}`}
                alignItems="center"
                justifyContent="space-between"
                gap="4"
                style={{ gap: '16px' }}
              >
                <StatusLight color={item.color}>
                  <Text
                    size="sm"
                    style={{
                      fontSize: '12.5px',
                      lineHeight: '17px',
                      color: 'rgba(255, 255, 255, 0.88)',
                    }}
                  >
                    {item.label}
                  </Text>
                </StatusLight>
                <Text
                  size="sm"
                  weight="bold"
                  style={{
                    fontSize: '12.5px',
                    lineHeight: '17px',
                    fontVariantNumeric: 'tabular-nums',
                    color: '#ffffff',
                  }}
                >
                  {item.value}
                </Text>
              </Row>
            ))}
          </Column>
        ) : (
          <Row alignItems="center">
            <StatusLight color={color}>
              <Text
                size="sm"
                style={{
                  fontSize: '12.5px',
                  lineHeight: '17px',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {value}
              </Text>
            </StatusLight>
          </Row>
        )}
      </Column>
    </FloatingTooltip>
  );
}
