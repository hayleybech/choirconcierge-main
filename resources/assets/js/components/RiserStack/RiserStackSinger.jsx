import React, {useMemo} from "react";
import {cmToInFt} from "../../Pages/Singers/components/HeightToggle";
import {voicePartColourClasses} from "../VoicePartTag";
 
const RiserStackSinger = ({ singerId, name, imageUrl, radius, onClick, isSelected, showHeight, showImperial, singerHeight, isMe, voicePartColour }) => {
	const labelHeight = 15;
	const labelWidth = 35;
	const nameOffsetY = 15;

	const heightImperial = cmToInFt(singerHeight);

	const namePosition = useMemo( () => ({
		x: radius,
		y: 2 * radius + nameOffsetY,
	}), [radius, radius, radius]);

	const labelPosition = useMemo(() => ({
		x: namePosition.x - labelWidth / 2,
		y: namePosition.y - 12,
		height: labelHeight,
		width: labelWidth,
	}), [namePosition]);

	const singerInitials = useMemo(() =>
		name.split(' ')
			.map(name => name.charAt(0).toUpperCase())
			.join('')
	, [name]);
	const voicePartStrokeColour = voicePartColour
		? `var(--color-${voicePartColourClasses[voicePartColour] ? voicePartColour : 'gray'}-500)`
		: null;

	return (
		<>
			<circle
				cx={radius}
				cy={radius}
				r={radius}
				style={{
					fill: `url(#img_${singerId})`,
					stroke: voicePartStrokeColour || (isSelected ? 'var(--color-purple-500)' : 'transparent'),
					strokeWidth: isSelected ? '4px' : '2px',
				}}
				onClick={onClick}
			/>
			<rect
				x={labelPosition.x}
				y={labelPosition.y}
				width={labelPosition.width}
				height={labelPosition.height}
				style={{
					fill: isMe ? 'var(--color-purple-500)' : '#eee',
					rx: '10px'
			}}
			/>
			<text
				x={namePosition.x}
				y={namePosition.y}
				textAnchor="middle"
				style={{
					fill: isMe ? 'white' : '#333',
					fontSize: '12px',
					fontWeight: 600,
			}}
			>
				{showHeight ? (
					<>
					{Number.isNaN(singerHeight) ? '?' : (
						<>
							{showImperial
								? `${heightImperial.feet} ft ${heightImperial.feet} in`
								: `${Math.round(singerHeight)} cm`}
						</>
					)}
					</>
				) : singerInitials}
			</text>
			<defs>
				<pattern
					id={`img_${singerId}`}
					patternUnits="objectBoundingBox"
					patternContentUnits="objectBoundingBox"
					width="1"
					height="1"
				>
					<image xlinkHref={imageUrl} x="0" y="0" width="1" height="1" />
				</pattern>
			</defs>
		</>
	);
}

export default RiserStackSinger;
