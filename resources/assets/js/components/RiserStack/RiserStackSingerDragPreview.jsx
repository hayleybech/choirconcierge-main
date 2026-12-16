import React from 'react';
import RiserStackSinger from './RiserStackSinger';

const RiserStackSingerDragPreview = ({singer, showHeights, showImperial, currentUserId, voiceParts}) => (
	<div className="pointer-events-none drop-shadow-lg" aria-hidden="true">
		<svg width="72" height="72" viewBox="0 0 72 72" className="overflow-visible">
			<g transform="translate(10 4)">
				<RiserStackSinger
					singerId={singer.id}
					name={singer.user.name}
					imageUrl={singer.user_avatar_thumb_url || singer.user.avatar_url}
					radius={26}
					showHeight={showHeights}
					showImperial={showImperial}
					singerHeight={Math.round(singer.user.height)}
					isMe={singer.user.id === currentUserId}
					voicePartColour={voiceParts.find(voicePart =>
						singer.enrolments?.some(enrolment => enrolment.voice_part_id === voicePart.id)
					)?.colour}
				/>
			</g>
		</svg>
	</div>
);

export default RiserStackSingerDragPreview;