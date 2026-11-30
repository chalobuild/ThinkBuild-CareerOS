import Svg, { Circle } from 'react-native-svg';
import { Text, View } from 'react-native';

interface RoleMatchRingProps {
  percentage: number;
  size?: number;
  strokeWidth?: number;
}

export default function RoleMatchRing({
  percentage,
  size = 72,
  strokeWidth = 6,
}: RoleMatchRingProps) {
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
          stroke="rgba(255,255,255,0.25)"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Filled arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#ffffff"
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${gap}`}
          strokeDashoffset={circumference * 0.25}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View className="items-center">
        <Text className="font-poppins-bold text-xl text-white leading-6">{percentage}%</Text>
        <Text className="font-poppins-bold text-[8px] tracking-wider text-purple-200 uppercase">
          Role Match
        </Text>
      </View>
    </View>
  );
}
