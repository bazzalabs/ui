import { IssuesTable } from './_/components/issues-table'

export default function Page() {
  return (
    <div className="flex flex-col rounded-lg border shadow-md p-8 m-8">
      <IssuesTable />
    </div>
  )
}
