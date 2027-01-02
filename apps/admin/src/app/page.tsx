import { Suspense } from "react";
import { Container } from "@binary/ui";
import { ProblemList } from "@/features/problem-admin";
import { AdminHeader } from "@/widgets/admin-header";

export default function AdminHomePage() {
	return (
		<>
			<AdminHeader />
			<Container className="py-8">
				{/* `useSearchParams` statik eksportda Suspense chegarasini talab qiladi. */}
				<Suspense>
					<ProblemList />
				</Suspense>
			</Container>
		</>
	);
}
