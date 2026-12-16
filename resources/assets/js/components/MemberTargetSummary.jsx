import React from 'react';
import Badge from './Badge';
import EnsembleBadge from './EnsembleBadge';
import VoicePartTag from './VoicePartTag';
import SingerStatus from '../SingerStatus';
import SingerStatusTag from './SingerStatusTag';

const MemberTargetSummary = ({ ensembles = [], member_users = [], member_roles = [], member_voice_parts = [], member_singer_statuses = [] }) => {
	const tags = [
		...ensembles.map(ensemble => <EnsembleBadge key={`ensemble-${ensemble.id}`} ensemble={ensemble} />),
		...member_users.map(singer => (
			<Badge key={`singer-${singer.id}`} colour="bg-gray-100 text-gray-800">
				{singer.name}
			</Badge>
		)),
		...member_roles.map(role => (
			<Badge key={`role-${role.id}`} colour="bg-gray-100 text-gray-800">
				{role.name}
			</Badge>
		)),
		...member_voice_parts.map(voicePart => (
			<VoicePartTag
				key={`voice-part-${voicePart.id}`}
				title={voicePart.title}
				colour={voicePart.colour}
			/>
		)),
		...member_singer_statuses.map(status => (
			<SingerStatusTag
				key={`singer-status-${status.memberable_id}`}
				status={new SingerStatus(status.memberable_id)}
				withLabel
			/>
		)),
	];

	return tags.length > 0 ? (
		<div className="flex flex-wrap gap-1">{tags}</div>
	) : (
		<span>All active members</span>
	);
};

export default MemberTargetSummary;