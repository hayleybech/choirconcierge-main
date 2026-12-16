export function resolveRiserStackDropAction(source, target) {
	if (
		source?.type !== 'singer' ||
		!['holding', 'spot'].includes(source.source) ||
		!source.singer ||
		!target
	) {
		return null;
	}

	if (target.type === 'spot' && target.position) {
		return {
			type: 'place-on-spot',
			source: source.source,
			singer: source.singer,
			position: target.position,
		};
	}

	if (target.type === 'holding-area' && source.source === 'spot') {
		return {type: 'return-to-holding-area', singer: source.singer};
	}

	return null;
}

export function placeSingerAtRiserSpot(singerPositions, singer, position) {
	return [
		...singerPositions.filter(stackSinger => stackSinger.id !== singer.id),
		{...singer, position},
	];
}