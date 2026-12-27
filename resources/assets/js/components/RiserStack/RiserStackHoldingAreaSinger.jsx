import React from 'react';
import { useDraggable } from '@dnd-kit/core';
import classNames from '../../classNames';
import { cmToInFt } from '../../Pages/Singers/components/HeightToggle';
import VoicePartTag from '../VoicePartTag';

const RiserStackHoldingAreaSinger = ({ singer, voiceParts, isSelected, onSelect, showImperial, dragEnabled }) => {
	const {attributes, listeners, setNodeRef, isDragging} = useDraggable({
		id: `holding-singer-${singer.id}`,
		data: {type: 'singer', source: 'holding', singer},
		disabled: !dragEnabled,
	});

	return (
		<li>
			<div
				ref={setNodeRef}
				className={classNames(
					'relative flex items-center justify-between space-x-3 px-6 sm:px-4 xl:px-6 py-2',
					isSelected ? 'bg-purple-400 ring-2 ring-inset ring-purple-500' : 'bg-white hover:bg-purple-300',
					isDragging && 'opacity-30'
				)}
			>
				<div className="flex min-w-0 items-center space-x-2 xl:space-x-3">
					<div className="shrink-0">
						<img className="size-6 xl:size-8 rounded-md" src={singer.user.avatar_url} alt={singer.user.name} />
					</div>
					<div className="flex min-w-0 items-center justify-between">
						<button
							{...attributes}
							{...listeners}
							type="button"
							onClick={onSelect}
							className={classNames('focus:outline-none', dragEnabled && 'lg:cursor-grab')}
						>
							<span className="absolute inset-0" aria-hidden="true" />
							<span className="truncate text-sm font-medium">{singer.user.name}</span>
						</button>
					</div>
				</div>
				<div className="relative z-10 flex shrink-0 items-center gap-3 pointer-events-none">
					<div className="flex items-center gap-1">
						{voiceParts.map(voicePart => (
							<VoicePartTag
								key={voicePart.id}
								title={voicePart.title}
								colour={voicePart.colour}
								compact
							/>
						))}
					</div>
					<div className="text-sm text-gray-500 sm:hidden lg:block">
						{!Number.isNaN(singer.user.height) && (
							<>
								{showImperial
									? `${cmToInFt(singer.user.height).feet} ft ${cmToInFt(singer.user.height).feet} in`
									: `${Math.round(singer.user.height)} cm`}
							</>
						)}
					</div>
				</div>
			</div>
		</li>
	);
};

export default RiserStackHoldingAreaSinger;