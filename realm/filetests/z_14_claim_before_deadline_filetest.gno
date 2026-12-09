// PKGPATH: gno.land/r/gpolnft/vaultflow/filetests/z_14_claim_before_deadline
package z_14_claim_before_deadline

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
	vaultflow.ClaimAfterDeadline(cross(cur), id)
}

// Error:
// vaultflow: deadline has not passed yet
