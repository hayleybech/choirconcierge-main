import React from 'react';
import { Link } from '@inertiajs/react';
import Badge from '../../components/Badge';
import EnsembleBadge from '../../components/EnsembleBadge';
import VoicePartTag from '../../components/VoicePartTag';
import useRoute from '../../hooks/useRoute';
import MemberLink from './MemberLink';
import ChannelName from './ChannelName';

const ChannelSidebar = ({ category, section }) => {
	const { route } = useRoute();

	if (!category?.id) {
		return null;
	}

	const members = [...(category.members ?? [])].sort(
		(firstMember, secondMember) => Number(Boolean(secondMember.is_moderator)) - Number(Boolean(firstMember.is_moderator))
	);
	const audienceTags = category.audience_tags ?? [];
	const availableToAll = category.available_to_all ?? category.is_choir_wide;
	const styledAudienceTags = [
		...audienceTags
			.filter(audienceTag => audienceTag.type === 'ensemble')
			.map(audienceTag => ({
				id: audienceTag.id,
				tag: <EnsembleBadge ensemble={{ id: audienceTag.id, name: audienceTag.name }} />,
			})),
		...audienceTags
			.filter(audienceTag => audienceTag.type === 'singer')
			.map(audienceTag => ({ id: audienceTag.id, tag: <Badge>{audienceTag.name}</Badge> })),
		...audienceTags
			.filter(audienceTag => audienceTag.type === 'role')
			.map(audienceTag => ({ id: audienceTag.id, tag: <Badge>{audienceTag.name}</Badge> })),
		...audienceTags
			.filter(audienceTag => audienceTag.type === 'voice_part')
			.map(audienceTag => ({
				id: audienceTag.id,
				tag: <VoicePartTag title={audienceTag.name} colour={audienceTag.colour} />,
			})),
	];

	const overview = (
		<section aria-label="Channel overview">
			<Link
				href={route('forum.categories.topics.index', { forum_category: category.id })}
				className="text-md font-medium text-purple-800 hover:underline"
			>
				<ChannelName name={category.title} colour={category.colour} />
			</Link>
			{category.description && <p className="mt-2 text-sm text-gray-600">{category.description}</p>}
			<div className="mt-2">
				<p className="text-sm font-medium text-gray-700">Available to:</p>
				{availableToAll ? (
					<p className="mt-1 text-sm text-gray-600">All active members</p>
				) : styledAudienceTags.length > 0 ? (
					<ul className="mt-2 flex flex-wrap gap-1">
						{styledAudienceTags.map(({ id, tag }) => (
							<li key={id}>{tag}</li>
						))}
					</ul>
				) : (
					<p className="mt-1 text-sm text-gray-500">No active members match this audience.</p>
				)}
			</div>
		</section>
	);
	const channelMembers = (
		<section
			aria-label="Channel members"
			className={
				section === 'members' ? 'flex min-h-0 flex-1 flex-col' : section === 'mobile' ? '-mr-4' : undefined
			}
		>
			{section === 'mobile' && <h4 className="mb-3 text-sm font-semibold text-gray-700">Members</h4>}
			{members.length > 0 ? (
				<ul
					className={`${
						section === 'members' ? 'min-h-0 flex-1' : section === 'mobile' ? 'max-h-80 pr-4' : 'max-h-80'
					} space-y-3 overflow-y-auto`}
				>
					{members.map(member => (
						<li key={member.id} className="flex min-w-0 items-center gap-2">
							{member.avatar_url ? (
								<img
									src={member.avatar_url}
									alt={member.name}
									className="h-8 w-8 shrink-0 rounded-full object-cover"
								/>
							) : (
								<span
									aria-hidden="true"
									className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-purple-100 text-sm font-semibold text-purple-800"
								>
									{member.name.charAt(0).toUpperCase()}
								</span>
							)}
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-1">
									<MemberLink membershipId={member.id} className="truncate text-sm font-medium">
										{member.name}
									</MemberLink>
									{member.is_moderator && (
										<span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs font-medium text-purple-800">
											Channel Moderator
										</span>
									)}
								</div>
								{((member.voice_parts?.length ?? 0) > 0 || (member.roles?.length ?? 0) > 0) && (
									<div className="mt-1 flex flex-wrap items-center gap-1">
										{member.voice_parts?.map(voicePart => (
											<VoicePartTag
												key={voicePart.id ?? voicePart.title}
												title={voicePart.title}
												colour={voicePart.colour}
												compact
											/>
										))}
										{member.roles?.map(role => (
											<Badge key={role.id} compact>
												{role.name}
											</Badge>
										))}
									</div>
								)}
							</div>
						</li>
					))}
				</ul>
			) : (
				<p className="mt-2 text-sm text-gray-500">No active members have access to this channel.</p>
			)}
		</section>
	);

	if (section === 'overview') {
		return overview;
	}

	if (section === 'members') {
		return channelMembers;
	}

	return (
		<div className="space-y-5">
			{overview}
			{channelMembers}
		</div>
	);
};

export default ChannelSidebar;
