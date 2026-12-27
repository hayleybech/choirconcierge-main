import React, { Fragment } from 'react';
import { Dialog as BaseDialog, Transition } from '@headlessui/react';
 
const FilterDialog = ({ isOpen, setIsOpen, children, forceMobileOnDesktop = false }) => (
	<Transition.Root show={isOpen} as={Fragment}>
		<BaseDialog
			as="div"
			className={`fixed inset-x-0 top-[47px] bottom-0 z-40 ${
				forceMobileOnDesktop ? 'lg:inset-0 lg:flex lg:justify-end' : ''
			}`}
			onClose={setIsOpen}
		>
			<Transition.Child
				as={Fragment}
				enter="ease-out duration-300"
				enterFrom="opacity-0"
				enterTo="opacity-100"
				leave="ease-in duration-200"
				leaveFrom="opacity-100"
				leaveTo="opacity-0"
			>
				<BaseDialog.Overlay
					className={`fixed inset-x-0 bottom-0 top-[47px] ${
						forceMobileOnDesktop ? 'bg-gray-500/75 lg:inset-0 lg:bg-black/60' : 'bg-gray-500/75'
					}`}
				/>
			</Transition.Child>

			<Transition.Child
				as={Fragment}
				enter="transform transition ease-out duration-300"
				enterFrom="translate-x-full"
				enterTo="translate-x-0"
				leave="transform transition ease-in duration-200"
				leaveFrom="translate-x-0"
				leaveTo="translate-x-full"
			>
				<div
					className={`relative z-30 h-full w-full overflow-y-auto bg-white ${
						forceMobileOnDesktop ? 'lg:w-120 lg:max-w-[calc(100vw-1rem)] lg:shrink-0' : ''
					}`}
				>
					{children}
				</div>
			</Transition.Child>
		</BaseDialog>
	</Transition.Root>
);

export default FilterDialog;
