import Svg, { Circle } from 'react-native-svg';
import { Text, View } from 'react-native';

interface ProfileReadinessRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  fillColor?: string;
  textColor?: string;
}

export default function ProfileReadinessRing({
  percentage,
  size = 56,
  strokeWidth = 5,
  trackColor = 'rgba(255,255,255,0.25)',
  fillColor = '#ffffff',
  textColor = '#ffffff',
}: ProfileReadinessRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = (percentage / 100) * circumference;
  const gap = circumference - filled;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {/* Background track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Filled arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={fillColor}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${gap}`}
          strokeDashoffset={circumference * 0.25}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <Text className="font-poppins-bold text-sm" style={{ color: textColor }}>
        {percentage}%
      </Text>
    </View>
  );
}
