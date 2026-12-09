// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_08_duplicate_submit
package z_08_duplicate_submit

import (
	"chain"
	"testing"

	"gno.land/p/nt/testutils/v0"
	"gno.land/r/gpolnft/vaultflow"
)

func main(cur realm) {
	client := testutils.TestAddress("client")
	freelancer := testutils.TestAddress("freelancer")
	arbiter := testutils.TestAddress("arbiter")
	testing.SetRealm(testing.NewUserRealm(client))
	testing.SetOriginCaller(client)
	testing.SetOriginSend(chain.Coins{{Denom: vaultflow.Denom, Amount: 500}})
	id := vaultflow.CreateEscrow(cross(cur), freelancer, arbiter, "Audit", "Desc", 7, "M1", "500")

	testing.SetRealm(testing.NewUserRealm(freelancer))
	testing.SetOriginCaller(freelancer)
	vaultflow.SubmitMilestone(cross(cur), id, 0)
	vaultflow.SubmitMilestone(cross(cur), id, 0)
}

// Error:
// vaultflow: milestone already submitted or not in Funded state
