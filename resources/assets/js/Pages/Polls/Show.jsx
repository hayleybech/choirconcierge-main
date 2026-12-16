import React from 'react';
import TenantLayout from '../../Layouts/TenantLayout';
import AppHead from '../../components/AppHead';
import {
	PageHeader,
	PageHeaderActions,
	PageHeaderBreadcrumbs,
	PageHeaderContent,
	PageHeaderMeta,
	PageHeaderTitle,
	PageHeaderTitleRow,
} from '../../components/PageHeader/PageHeader';
import PageTopBar, { PageActionsMenu, PageTopNavigation } from '../../components/PageTopBar';
import ActionMenuItem from '../../components/ActionMenu/ActionMenuItem';
import useRoute from '../../hooks/useRoute';
import { useForm } from '@inertiajs/react';
import Button from '../../components/inputs/ButtonV2';
import FormWrapper from '../../components/FormWrapper';
import Form from '../../components/Form';
import FormSection from '../../components/FormSection';
import FormFooter from '../../components/FormFooter';
import Label from '../../components/inputs/Label';
import RadioGroup from '../../components/inputs/RadioGroup';
import { FancyCheckboxGroup } from '../../components/inputs/CheckboxGroup';
import Icon from '../../components/Icon';
import DateTag from '../../components/DateTag';
import Badge from '../../components/Badge';
import Prose from '../../components/Prose';
import PollOptionVoters from '../../components/PollOptionVoters';
import MemberTargetSummary from '../../components/MemberTargetSummary';

const Show = ({ poll, my_vote_option_ids = [], setSidebarOpen }) => {
	const { route } = useRoute();
	const { data, setData, post, processing, errors } = useForm({
		option_ids: my_vote_option_ids,
	});
	const isClosed = poll.is_closed;
	const actions = [
		{
			label: 'Edit',
			href: route('polls.edit', { poll: poll.id }),
			icon: 'pencil',
			intent: 'secondary',
			weight: 'outline',
		},
		!isClosed && {
			label: 'Close Poll',
			href: route('polls.close', { poll: poll.id }),
			method: 'put',
			icon: 'lock',
			intent: 'secondary',
		},
		isClosed && {
			label: 'Re-open Poll',
			href: route('polls.open', { poll: poll.id }),
			method: 'put',
			icon: 'lock-open',
			intent: 'secondary',
		},
	].filter(Boolean);

	const toggle = id => {
		if (poll.can_vote_multiple) {
			setData(
				'option_ids',
				data.option_ids.includes(id) ? data.option_ids.filter(x => x !== id) : [...data.option_ids, id]
			);
		} else {
			setData('option_ids', [id]);
		}
	};

	const submit = e => {
		e.preventDefault();
		post(route('polls.vote', { poll: poll.id }));
	};

	const breadcrumbs = [
		{ name: 'Polls', url: route('polls.index') },
		{ name: poll.title, url: route('polls.show', { poll: poll.id }) },
	];

	return (
		<>
			<AppHead title={poll.title} />
			<PageTopBar setSidebarOpen={setSidebarOpen}>
				<PageTopNavigation breadcrumbs={breadcrumbs}></PageTopNavigation>
				<PageActionsMenu>
					{actions.map((action, key) => (
						<ActionMenuItem key={key} url={action.href} method={action.method} intent={action.intent}>
							<Icon icon={action.icon} mr />
							{action.label}
						</ActionMenuItem>
					))}
				</PageActionsMenu>
			</PageTopBar>
			<PageHeader>
				<PageHeaderContent>
					<PageHeaderBreadcrumbs breadcrumbs={breadcrumbs} />
					<PageHeaderTitleRow>
						<PageHeaderTitle>
							<Icon icon="poll" type="solid" className="mr-2" />
							{poll.title}
						</PageHeaderTitle>
						<PageHeaderActions>
							{actions.map(action => (
								<Button
									key={action.label}
									{...action}
									size="md"
									weight={action.weight ?? 'clear'}
								>
									<Icon icon={action.icon} mr />
									{action.label}
								</Button>
							))}
						</PageHeaderActions>
					</PageHeaderTitleRow>
					<PageHeaderMeta>
						<div className="text-sm text-gray-600 flex gap-1">
							<span className="font-semibold">Status:</span>
							{poll.is_closed ? (
								<span className="text-gray-600 flex items-center">
									<Icon icon="lock" mr /> Closed
								</span>
							) : (
								<span className="text-emerald-700 flex items-center">
									<Icon icon="lock-open" mr /> Open
								</span>
							)}
						</div>
						<div className="text-sm text-gray-600">
							<span className="font-semibold">Deadline:</span>{' '}
							{poll.close_at ? new Date(poll.close_at).toLocaleString() : 'None'}
						</div>
						{poll.ensembles?.length > 0 && (
							<div className="text-sm text-gray-600 flex flex-wrap gap-1 items-center">
								<span className="font-semibold">Ensembles:</span>
								{poll.ensembles.map(ensemble => (
									<Badge key={ensemble.id} colour="bg-purple-100 text-purple-800">
										{ensemble.name}
									</Badge>
								))}
							</div>
						)}
						<DateTag
							icon="pencil"
							label="Created"
							date={poll.created_at}
							format="DATETIME_SHORT"
							className="text-gray-400"
						/>
						<DateTag
							icon="pencil"
							label="Updated"
							date={poll.updated_at}
							format="DATETIME_SHORT"
							className="text-gray-400"
						/>
					</PageHeaderMeta>
				</PageHeaderContent>
			</PageHeader>

			<FormWrapper>
				<Form onSubmit={submit}>
					{poll.description && (
						<FormSection title="Description">
							<div className="sm:col-span-6 prose max-w-none">
								<Prose content={poll.description} />
							</div>
						</FormSection>
					)}
					<FormSection title="Available to">
						<div className="sm:col-span-6">
							<MemberTargetSummary
								ensembles={poll.ensembles}
								member_users={poll.member_users}
								member_roles={poll.member_roles}
								member_voice_parts={poll.member_voice_parts}
							/>
						</div>
					</FormSection>
					<FormSection title="Cast your vote">
						<div className="sm:col-span-6">
							{poll.can_vote_multiple ? (
								<FancyCheckboxGroup
									name="recipient_roles"
									options={poll.options.map(opt => ({
										id: opt.id,
										name: opt.label,
										description: (
										<div className="flex items-center gap-2">
											{(opt.votes_count ?? 0) === 0 && <span>0 votes</span>}
											{!poll.is_anonymous && <PollOptionVoters option={opt} />}
											</div>
										),
									}))}
									value={data.option_ids}
									onChange={value => toggle(value)}
									vertical
									disabled={isClosed}
								/>
							) : (
								<RadioGroup
									label={<Label label="Poll Options" />}
									options={poll.options.map(opt => ({
										id: opt.id,
										name: opt.label,
										description: (
										<div className="flex items-center gap-2">
											{(opt.votes_count ?? 0) === 0 && <span>0 votes</span>}
											{!poll.is_anonymous && <PollOptionVoters option={opt} />}
											</div>
										),
									}))}
									selected={data.option_ids[0]}
									setSelected={value => toggle(value)}
									vertical
									contentVertical={false}
									disabled={isClosed}
								/>
							)}
						</div>
					</FormSection>

					<FormFooter className="flex justify-end">
						<Button type="submit" intent="primary" weight="solid" disabled={isClosed || processing}>
							{my_vote_option_ids.length > 0 ? 'Update Vote' : 'Submit Vote'}
						</Button>
					</FormFooter>
				</Form>
			</FormWrapper>
		</>
	);
};

Show.layout = page => <TenantLayout children={page} />;

export default Show;
